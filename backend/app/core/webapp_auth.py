"""
Telegram WebApp initData validation.
Implements HMAC-SHA256 validation as specified in Telegram documentation.
"""
import hashlib
import hmac
import json
import time
from dataclasses import dataclass
from typing import Optional
from urllib.parse import parse_qs, unquote


@dataclass
class WebAppUser:
    """Parsed user data from Telegram WebApp."""
    id: int
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    username: Optional[str] = None
    language_code: Optional[str] = None
    is_premium: bool = False
    allows_write_to_pm: bool = False


def validate_init_data(init_data: str, bot_token: str, max_age_seconds: int = 86400) -> Optional[WebAppUser]:
    """
    Validate Telegram WebApp initData and return user info.
    
    Args:
        init_data: The raw initData string from Telegram WebApp
        bot_token: The bot token for HMAC validation
        max_age_seconds: Maximum age of the initData (default 24 hours)
    
    Returns:
        WebAppUser if validation succeeds, None otherwise
    """
    try:
        # Parse the initData as URL-encoded query string
        parsed = parse_qs(init_data, keep_blank_values=True)
        
        # Extract hash for verification
        received_hash = parsed.get("hash", [None])[0]
        if not received_hash:
            return None
        
        # Check auth_date for freshness
        auth_date_str = parsed.get("auth_date", [None])[0]
        if not auth_date_str:
            return None
        
        auth_date = int(auth_date_str)
        current_time = int(time.time())
        
        if current_time - auth_date > max_age_seconds:
            return None  # initData is too old
        
        # Build the data-check-string
        # All keys except 'hash', sorted alphabetically, in format "key=value\n"
        data_check_parts = []
        for key in sorted(parsed.keys()):
            if key != "hash":
                value = parsed[key][0]
                data_check_parts.append(f"{key}={value}")
        
        data_check_string = "\n".join(data_check_parts)
        
        # Calculate HMAC-SHA256
        # secret_key = HMAC-SHA256(bot_token, "WebAppData")
        secret_key = hmac.new(
            b"WebAppData",
            bot_token.encode("utf-8"),
            hashlib.sha256
        ).digest()
        
        # hash = HMAC-SHA256(secret_key, data_check_string)
        calculated_hash = hmac.new(
            secret_key,
            data_check_string.encode("utf-8"),
            hashlib.sha256
        ).hexdigest()
        
        # Compare hashes
        if not hmac.compare_digest(calculated_hash, received_hash):
            return None
        
        # Parse user data
        user_data_str = parsed.get("user", [None])[0]
        if not user_data_str:
            return None
        
        user_data = json.loads(unquote(user_data_str))
        
        return WebAppUser(
            id=user_data["id"],
            first_name=user_data.get("first_name"),
            last_name=user_data.get("last_name"),
            username=user_data.get("username"),
            language_code=user_data.get("language_code"),
            is_premium=user_data.get("is_premium", False),
            allows_write_to_pm=user_data.get("allows_write_to_pm", False),
        )
    
    except (ValueError, KeyError, json.JSONDecodeError):
        return None

