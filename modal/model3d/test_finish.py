"""python -m unittest test_finish (needs numpy and pillow)"""
import unittest

import numpy as np

from finish import lift

GREEN, DARK_GREEN, GOLD = [.25, .5, .38], [.024, .09, .05], [.78, .59, .35]


def paint(*colors):
    return np.repeat(np.array(colors, dtype=np.float32)[None], 200, 0)


class Lift(unittest.TestCase):
    def test_a_dark_reading_gets_the_picture_s_light_back(self):
        made = lift(paint(DARK_GREEN, DARK_GREEN, GOLD), paint(GREEN, GREEN, GOLD))
        self.assertTrue(np.abs(made[0, 0] - GREEN).max() < .16, made[0, 0])
        self.assertTrue(np.abs(made[0, 2] - GOLD).max() < .06, made[0, 2])

    def test_right_colors_stay(self):
        right = paint(GREEN, GOLD)
        self.assertIs(lift(right, paint(GREEN, GOLD)), right)
        self.assertIs(lift(right, paint(DARK_GREEN)), right)

    def test_black_objects_stay_dark_and_an_empty_cutout_changes_nothing(self):
        black = paint([.05, .05, .05])
        self.assertLess(lift(black, paint([.12, .12, .12])).max(), .15)
        self.assertIs(lift(black, paint([0, 0, 0])), black)


if __name__ == "__main__":
    unittest.main()
