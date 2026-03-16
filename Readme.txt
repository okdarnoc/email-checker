import smtplib
from datetime import datetime, timedelta
from typing import List
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import os

def send_email(account: str, to_emails: List[str], subject: str, message: str) -> bool:
    """
    Send emails using Gmail SMTP server.
    """
    # Email account configurations from environment variables
    EMAIL_CONFIGS = {
        "A": {
            "email": os.getenv("EMAIL_A"),
            "password": os.getenv("PASSWORD_A"),
            "name": "2CEXAM"
        },
        "B": {
            "email": os.getenv("EMAIL_B"),
            "password": os.getenv("PASSWORD_B"),
            "name": "Paradox"
        }
    }

    if account not in EMAIL_CONFIGS:
        return {"status": "error", "message": f"Invalid account identifier: {account}"}

    config = EMAIL_CONFIGS[account]
    sender_email = config["email"]
    password = config["password"]

    try:
        # Setup SMTP server connection
        server = smtplib.SMTP('smtp.gmail.com', 587)
        server.starttls()
        server.login(sender_email, password)

        # Send to each recipient individually
        for recipient in to_emails:
            mime_message = MIMEMultipart()
            mime_message['From'] = sender_email
            mime_message['To'] = recipient
            mime_message['Subject'] = subject
            mime_message.attach(MIMEText(message, 'plain'))
            server.send_message(mime_message)

        server.quit()
        return {"status": "success", "message": f"Emails sent successfully from {config['name']}"}

    except Exception as e:
        return {"status": "error", "message": str(e)}


def get_hk_time() -> datetime:
    """
    Get current time in Hong Kong (GMT+8)
    """
    return datetime.utcnow() + timedelta(hours=8)


def main(args):
    """
    Main handler for the serverless function.
    """
    # Recipients list
    recipients = [
        "info@2cexam.com",
        "info@paradox-management.com",
    ]

    # Current time in HK timezone
    current_time = get_hk_time()
    date_string = current_time.strftime("%Y/%m/%d %H:%M:%S")

    # Email content for each account
    email_contents = {
        "A": {
            "subject": f"Daily_Email_Testing-2CEXAM {date_string}",
            "message": f"This is to test if email-info@2cexam.com is successfully sent on {date_string} at GMT+8."
        },
        "B": {
            "subject": f"Daily_Email_Testing-Paradox {date_string}",
            "message": f"This is to test if email-info@paradox-management.com is successfully sent on {date_string} at GMT+8."
        }
    }

    # Send emails for both accounts
    results = {}
    for account in email_contents:
        content = email_contents[account]
        results[account] = send_email(account, recipients, content["subject"], content["message"])

    return results
