"""Ghana phone number normalisation."""
import re


def normalize_phone(raw: str) -> str:
    """Return the number as +233XXXXXXXXX. Accepts 0XXXXXXXXX, 233XXXXXXXXX, +233..., with spaces or dashes."""
    digits = re.sub(r"[\s\-()]", "", raw or "")
    if digits.startswith("+"):
        digits = digits[1:]
    if not digits.isdigit():
        raise ValueError("Phone number must contain digits only")
    if len(digits) == 10 and digits.startswith("0"):
        local = digits[1:]
    elif len(digits) == 12 and digits.startswith("233"):
        local = digits[3:]
    else:
        raise ValueError("Enter a Ghana phone number, e.g. 024 123 4567")
    return "+233" + local
