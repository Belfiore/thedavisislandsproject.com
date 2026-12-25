import sys
import types
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parents[1] / 'scripts/scene/lanes.py'


class Stub(types.ModuleType):
    """What the script imports to read the lidar and the photograph, none of which is needed to see which step runs."""

    def __getattr__(self, name):
        return mock.MagicMock()


class LanesTest(unittest.TestCase):
    def ran(self, *words):
        """The steps that one call of scripts/scene/lanes.py goes through, in their order."""
        names = ('cv2', 'numpy', 'shapely', 'shapely.geometry', 'shapely.ops', 'common', 'grounds', 'shade')
        with mock.patch.dict(sys.modules, {n: Stub(n) for n in names}), mock.patch.object(sys, 'argv', ['lanes.py', *words]), mock.patch.object(sys, 'path', list(sys.path)):
            text, ran = HERE.read_text(), []
            steps, call = text.split("if __name__ == '__main__':")
            own = {'__name__': '__main__', '__file__': str(HERE)}
            exec(compile(steps, str(HERE), 'exec'), own)
            for step in ('find', 'alleys', 'add'):
                self.assertIn(f'lanes.py {step}', own['__doc__'])
                own[step] = lambda step=step: ran.append(step)
            exec(compile('if True:' + call, str(HERE), 'exec'), own)
        return ran

    def test_the_plain_call_writes_the_alleys_and_then_the_rest(self):
        self.assertEqual(self.ran(), ['alleys', 'add'])

    def test_each_step_can_be_run_by_itself(self):
        for step in ('find', 'alleys', 'add'):
            self.assertEqual(self.ran(step), [step])


if __name__ == '__main__':
    unittest.main()
