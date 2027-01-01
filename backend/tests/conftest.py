"""Tests use their own empty storage folder, never the real one."""

import os
import tempfile

os.environ["MODELCOUNCIL_STORAGE"] = tempfile.mkdtemp(prefix="modelcouncil-test-")
