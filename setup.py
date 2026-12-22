from tempfile import TemporaryDirectory

from setuptools import setup

with TemporaryDirectory() as staging:
    setup(options={"build": {"build_base": staging}})
