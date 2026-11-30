# The forest is a photographed 360 degree panorama (CC0), reframed through a virtual lens.
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib

lib.reset()
lib.sky("autumn_forest_04", strength=1.0, tint=(1.1, 0.97, 0.82), contrast=1.08)
azimuth = (0.5 - 0.59) * math.tau
tilt = math.radians(4.0)
lib.camera((0, 0, 0), (math.cos(azimuth), math.sin(azimuth), math.tan(tilt)), lens=22)
lib.render("autumn-leaves", samples=24, exposure=-0.3)
