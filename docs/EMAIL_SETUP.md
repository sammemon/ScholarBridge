# ScholarBridge email setup

Gmail handles inquiries and replies in its inbox. Supabase Auth sends account emails through Gmail SMTP. These settings work with Supabase Free and a personal Gmail account.

1. [Create the Google account](https://accounts.google.com/signup) and check whether the desired Gmail address is available. Enable [2-Step Verification](https://support.google.com/accounts/answer/185839) and create a dedicated [Google app password](https://myaccount.google.com/apppasswords) for ScholarBridge.
2. In [ScholarBridge SMTP settings](https://supabase.com/dashboard/project/oolasmtbyljpkcdcmxkh/auth/smtp), enable custom SMTP. Use sender name `ScholarBridge`, the Gmail address as both sender and username, host `smtp.gmail.com`, and port `587`. Enter the app password directly in the Supabase SMTP password field. Never store it in source control, GitHub variables, or any mobile or browser environment.
3. In Supabase Authentication → Email, set the **Confirm signup** subject to **Confirm your ScholarBridge email** and paste [confirmation.html](../supabase/templates/confirmation.html). Set the **Reset password** subject to **Reset your ScholarBridge password** and paste [recovery.html](../supabase/templates/recovery.html). Keep email confirmation enabled. Review any other Auth email types you enable in this dashboard.
4. Set `EXPO_PUBLIC_SUPPORT_EMAIL` to the confirmed Gmail address in the mobile environment and add the same public address as a GitHub Actions repository variable. Rebuild the app. **Contact support** opens a draft addressed to that Gmail inbox.
5. Test with a separate inbox. Create a new ScholarBridge account and enter the confirmation code. Sign out, request a password reset, enter the recovery code, and sign in with the new password. Send an inquiry to the support address and reply from Gmail to verify both directions.

The Supabase CLI uses the checked-in templates with its local mail catcher. The hosted project uses the templates saved in its dashboard.
