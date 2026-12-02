def lambda_handler(event, context):
    # Accounts have no email or phone to verify, so confirm every sign-up immediately.
    event["response"]["autoConfirmUser"] = True
    return event
