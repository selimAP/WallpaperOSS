#include "audiospectrum.h"
#include "fft.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <mutex>

#ifdef WOSS_HAVE_PIPEWIRE
#include <pipewire/pipewire.h>
#include <spa/param/audio/format-utils.h>
#endif

static constexpr std::size_t sampleCount = 1024;
static constexpr float sampleRate = 48000.0f;

/// One PipeWire stream shared by all screens.
class AudioCapture
{
public:
    static std::shared_ptr<AudioCapture> shared()
    {
        static std::weak_ptr<AudioCapture> instance;
        auto capture = instance.lock();
        if (!capture) {
            capture = std::make_shared<AudioCapture>();
            instance = capture;
        }
        return capture;
    }

    /// Copies the newest samples, oldest first.
    std::array<float, sampleCount> latest()
    {
        std::array<float, sampleCount> result;
        const std::lock_guard lock(m_mutex);
        // The graph stops delivering when nothing plays; old samples count as silence.
        if (std::chrono::steady_clock::now() - m_written > std::chrono::milliseconds(250))
            return {};
        for (std::size_t i = 0; i < sampleCount; ++i)
            result[i] = m_ring[(m_head + i) % sampleCount];
        return result;
    }

#ifdef WOSS_HAVE_PIPEWIRE
    AudioCapture()
    {
        pw_init(nullptr, nullptr);
        m_loop = pw_thread_loop_new("woss-audio", nullptr);
        if (!m_loop)
            return;

        static const pw_stream_events events = [] {
            pw_stream_events e{};
            e.version = PW_VERSION_STREAM_EVENTS;
            e.process = &AudioCapture::process;
            return e;
        }();

        pw_properties *properties = pw_properties_new(
            PW_KEY_MEDIA_TYPE, "Audio", PW_KEY_MEDIA_CATEGORY, "Capture", PW_KEY_MEDIA_ROLE, "Music",
            PW_KEY_NODE_LATENCY, "1024/48000", nullptr);
        // Listen to the output, and do not keep the sound card awake on our own.
        pw_properties_set(properties, PW_KEY_STREAM_CAPTURE_SINK, "true");
        pw_properties_set(properties, PW_KEY_NODE_PASSIVE, "true");

        m_stream = pw_stream_new_simple(pw_thread_loop_get_loop(m_loop), "WallpaperOSS Spectrum",
                                        properties, &events, this);
        if (!m_stream)
            return;

        uint8_t buffer[1024];
        spa_pod_builder builder;
        spa_pod_builder_init(&builder, buffer, sizeof(buffer));
        spa_audio_info_raw info{};
        info.format = SPA_AUDIO_FORMAT_F32;
        info.rate = static_cast<uint32_t>(sampleRate);
        info.channels = 1;
        const spa_pod *params[1] = {spa_format_audio_raw_build(&builder, SPA_PARAM_EnumFormat, &info)};

        pw_stream_connect(m_stream, PW_DIRECTION_INPUT, PW_ID_ANY,
                          static_cast<pw_stream_flags>(PW_STREAM_FLAG_AUTOCONNECT | PW_STREAM_FLAG_MAP_BUFFERS),
                          params, 1);
        pw_thread_loop_start(m_loop);
    }

    ~AudioCapture()
    {
        if (m_loop)
            pw_thread_loop_stop(m_loop);
        if (m_stream)
            pw_stream_destroy(m_stream);
        if (m_loop)
            pw_thread_loop_destroy(m_loop);
        pw_deinit();
    }

private:
    static void process(void *data)
    {
        auto *self = static_cast<AudioCapture *>(data);
        pw_buffer *buffer = pw_stream_dequeue_buffer(self->m_stream);
        if (!buffer)
            return;
        const spa_data &d = buffer->buffer->datas[0];
        if (d.data && d.chunk) {
            const uint32_t offset = std::min(d.chunk->offset, d.maxsize);
            const uint32_t size = std::min(d.chunk->size, d.maxsize - offset);
            const auto *samples = reinterpret_cast<const float *>(static_cast<const uint8_t *>(d.data) + offset);
            const std::lock_guard lock(self->m_mutex);
            self->m_written = std::chrono::steady_clock::now();
            for (uint32_t i = 0; i < size / sizeof(float); ++i) {
                self->m_ring[self->m_head] = samples[i];
                self->m_head = (self->m_head + 1) % sampleCount;
            }
        }
        pw_stream_queue_buffer(self->m_stream, buffer);
    }

    pw_thread_loop *m_loop = nullptr;
    pw_stream *m_stream = nullptr;
#endif

private:
    std::mutex m_mutex;
    std::array<float, sampleCount> m_ring{};
    std::size_t m_head = 0;
    std::chrono::steady_clock::time_point m_written{};
};

AudioSpectrum::AudioSpectrum(QObject *parent) : QObject(parent) {}
AudioSpectrum::~AudioSpectrum() = default;

bool AudioSpectrum::available() const
{
#ifdef WOSS_HAVE_PIPEWIRE
    return true;
#else
    return false;
#endif
}

void AudioSpectrum::setActive(bool active)
{
    if (active == m_active)
        return;
    m_active = active;
    if (active && available()) {
        m_capture = AudioCapture::shared();
    } else {
        m_capture.reset();
    }
    if (!active) {
        m_bands.fill(0.0f);
        emit bandsChanged();
    }
    emit activeChanged();
}

void AudioSpectrum::update(double time)
{
    std::array<float, 16> target{};

    if (m_demo) {
        for (int i = 0; i < 16; ++i)
            target[i] = static_cast<float>(
                std::clamp(0.45 + 0.3 * std::sin(time * 2.3 + i * 0.7) + 0.2 * std::sin(time * 5.1 + i * 1.9), 0.0, 1.0));
    } else if (m_capture) {
        const auto samples = m_capture->latest();
        std::array<std::complex<float>, sampleCount> data;
        for (std::size_t i = 0; i < sampleCount; ++i) {
            const float window = 0.5f - 0.5f * std::cos(2.0f * std::numbers::pi_v<float> * i / (sampleCount - 1));
            data[i] = samples[i] * window;
        }
        woss::fft(data);

        const float low = 50.0f, high = 14000.0f;
        const float binWidth = sampleRate / sampleCount;
        for (int band = 0; band < 16; ++band) {
            const float from = low * std::pow(high / low, band / 16.0f);
            const float to = low * std::pow(high / low, (band + 1) / 16.0f);
            const int first = std::max(1, static_cast<int>(from / binWidth));
            const int last = std::max(first + 1, static_cast<int>(to / binWidth));
            float peak = 0.0f;
            for (int bin = first; bin < last && bin < static_cast<int>(sampleCount / 2); ++bin)
                peak = std::max(peak, std::abs(data[bin]));
            // -60 dB .. 0 dB (relative to a full scale sine) mapped to 0 .. 1
            const float db = 20.0f * std::log10(peak / (sampleCount / 4.0f) + 1e-6f);
            target[band] = std::clamp((db + 60.0f) / 60.0f, 0.0f, 1.0f);
        }
    }

    bool changed = false;
    for (int i = 0; i < 16; ++i) {
        // Fast attack, slow release.
        const float factor = target[i] > m_bands[i] ? 0.65f : 0.18f;
        const float next = m_bands[i] + (target[i] - m_bands[i]) * factor;
        changed |= std::abs(next - m_bands[i]) > 0.0005f;
        m_bands[i] = next;
    }
    if (changed)
        emit bandsChanged();
}
