class APIError(Exception):
    """Simple stub for postgrest APIError used in tests.
    It mimics the interface of the real exception sufficiently for the test suite.
    """
    def __init__(self, error_dict=None):
        super().__init__(error_dict or {})
        self.error_dict = error_dict or {}

