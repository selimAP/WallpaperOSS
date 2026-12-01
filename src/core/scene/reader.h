#pragma once

#include <QByteArray>
#include <QString>

#include <cstdint>
#include <cstring>

namespace woss::scene {

/// Reads little endian values from untrusted data. Every access is bounds checked; after the first
/// failure all reads return zero and ok() stays false, so callers check once at the end.
class Reader
{
public:
    explicit Reader(const QByteArray &data, qsizetype start = 0) : m_data(data), m_pos(start) {}

    bool ok() const { return m_ok; }
    qsizetype position() const { return m_pos; }
    qsizetype remaining() const { return m_ok ? m_data.size() - m_pos : 0; }

    int32_t i32()
    {
        int32_t v = 0;
        if (!take(sizeof v))
            return 0;
        std::memcpy(&v, m_data.constData() + m_pos - sizeof v, sizeof v);
        return v;
    }

    QByteArray bytes(qint64 count)
    {
        if (count < 0 || count > remaining()) {
            m_ok = false;
            return {};
        }
        m_pos += count;
        return QByteArray(m_data.constData() + m_pos - count, count);
    }

    /// A string stored as a 32 bit length and its characters.
    QString lengthString(int maxLength = 4096)
    {
        const int32_t length = i32();
        if (length < 0 || length > maxLength) {
            m_ok = false;
            return {};
        }
        return QString::fromUtf8(bytes(length));
    }

    /// A zero terminated string of at most `maxLength` characters.
    QString zeroString(int maxLength = 32)
    {
        QByteArray out;
        while (m_ok) {
            if (!take(1))
                break;
            const char c = m_data[m_pos - 1];
            if (c == 0)
                return QString::fromLatin1(out);
            if (out.size() >= maxLength) {
                m_ok = false;
                break;
            }
            out.append(c);
        }
        return {};
    }

private:
    bool take(qsizetype count)
    {
        if (!m_ok || count > m_data.size() - m_pos) {
            m_ok = false;
            return false;
        }
        m_pos += count;
        return true;
    }

    const QByteArray &m_data;
    qsizetype m_pos;
    bool m_ok = true;
};

} // namespace woss::scene
