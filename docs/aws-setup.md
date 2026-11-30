# AWS setup guide

This repository is public. **Never put passwords, access keys, account numbers, or email
addresses in this file or anywhere else in the repository.**

| Part | When | Status |
|---|---|---|
| A. Account safety | A3 to A6 before Phase 3 | Below. A1 deferred, A2 already done |
| B. Gather values, C. Deploy backend, D. Connect GitHub | Phase 3 | Not written yet |
| E. Contact form and email | Phase 5 | Not written yet |
| F. Friendly Fire game files | Phase 6, once the game is done | Not written yet |
| G. Maintenance and recovery | Phase 3 | Not written yet |

**If your screen doesn't match a step, stop and ask.** AWS renames and moves things often. Nothing
in Part A is urgent enough to guess. If you send a screenshot, hide the account number and any
QR code or key.

---

# Part A: Account safety

Nothing in this part changes the website. Allow about 45 minutes. You need:

- The **root user** sign-in: the email and password used to create the AWS account.
- Your phone with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy, or
  similar).
- A password manager or another safe place for one new password.

Do the steps in order. A1 to A4 use the root user; A5 and A6 use the new user made in A4.

## A1. Move off the Free plan before it expires

> **Deferred by the owner.** Skip this unless it is needed later.

**Why:** the Free plan ends 6 months after sign-up, or sooner if its credits run out. If the
account isn't upgraded within 90 days after that, AWS permanently erases it, including the website.

### Sign in as root

1. In your browser, go to <https://console.aws.amazon.com>.
2. If you are already signed in, click your name in the top-right corner, click **Sign out**, and
   go to the address again.
3. Choose the **root user** sign-in option. Enter the root email and password, plus the MFA code
   if asked.
4. Click your name in the top-right corner. It should **not** say `something @ account`; that
   format means you're signed in as an IAM user instead of root.

### Find your plan and its end date

5. In the search bar at the very top, type `Billing and Cost Management` and click that result.
6. On its home page, look for a panel about Free Tier, your account plan, or credits, including
   the **Recommended actions** panel. The main console home page may show one too.
7. Write down the plan (Free or Paid), the expiration date or days remaining, and the credit
   balance.
8. If you can't find the credits, click **Credits** in the left menu.

### Upgrade

You can wait until nearer the end date, but do this before Part C.

9. Click **Upgrade plan** in the plan panel.
10. Read the page. If it asks for a payment method, check that the card shown is the one you want.
11. Click **Upgrade account**.

Some newer accounts have a different screen. If there is no **Upgrade plan**, go to
<https://settings.aws.com>, then click **Billing** > **Upgrade** > **Get started**, confirm the
payment method, and click **Upgrade account**. If it offers **Set spend limits**, don't set one
yet; tell me what it says.

- **You should see:** confirmation that the account is on the Paid plan.
- **Cost:** upgrading is free. Unused credits still apply until 12 months after sign-up. After
  that, the expected total is about $0.50 to $2 a month plus the domain renewal.
- **If there is no plan panel or upgrade button anywhere:** the account may already be Paid. Stop
  and tell me what you see.
- **Never** create or join an AWS Organization. It ends your credits immediately.
- **Undo:** not possible. An upgrade is permanent.

## A2. Get an email if costs rise

> **Done.** A budget already exists, so skip this.

1. Still signed in as root, open **Billing and Cost Management** as in A1.
2. In the left menu, click **Budgets**. If the menu is hidden, click the three-line icon at the
   top left.
3. Click **Create budget**.
4. Under **Budget setup**, choose **Customize (advanced)**.
5. Under **Budget types**, choose **Cost budget**. Click **Next**.
6. Fill in the page:

   | Field | Value |
   |---|---|
   | Budget name | `monthly-limit` |
   | Period | **Monthly** |
   | Budget renewal type | **Recurring budget** |
   | Start month | Leave as the current month |
   | Budgeting method | **Fixed** |
   | Enter your budgeted amount | `5.00` |
   | Budget scope, filters, advanced options | Leave unchanged |

7. Click **Next**.
8. Click **Add an alert threshold** and fill it in:

   | Field | Value |
   |---|---|
   | Threshold | `50`, with **% of budgeted amount** beside it |
   | Trigger | **Actual** |
   | Email recipients | Your email address |
   | Amazon SNS, chat alerts | Leave empty |

9. Click **Add alert threshold** again and repeat with `80`. Then repeat with `100`.
10. Click **Next**.
11. On **Attach actions**, change nothing. Click **Next**.
12. Check that it shows $5.00, Monthly, and three alerts. Click **Create budget**.
13. Check your email. If AWS sent a verification message, confirm it, or alerts won't arrive.

- **You should see:** `monthly-limit` in the budget list, at $5.00.
- **Know:** this only sends email. It doesn't stop spending, and cost figures lag.
- **Undo:** select the budget and delete it from the actions menu.

## A3. Protect the root user

1. Still signed in as root, click your name in the top-right corner, then **Security
   credentials**.
2. Find **Multi-Factor Authentication (MFA)**.
   - If a device is already listed, go to step 9.
   - If it's empty, continue.
3. Click **Assign MFA device**.
4. For **Device name**, type `alex-phone-root`. Choose **Authenticator app**. Click **Next**.
5. On your phone, open the authenticator app and choose to add an account.
6. On the AWS page, click **Show QR code** and scan it.
7. Type the current six digits into **MFA code 1**. Wait up to 30 seconds for new digits and type
   those into **MFA code 2**.
8. Click **Add MFA** right away, because codes expire.
9. On the same page, find **Access keys**. Write down whether any are listed.

- **You should see:** a device under MFA, and no access keys.
- **If an access key is listed:** don't delete it. Tell me, so we can check what uses it first.
- **If the codes are rejected:** set your phone's clock to automatic time and try new codes.
- **Know:** losing this phone makes root hard to recover. Turn on the app's backup or add a
  second MFA device here.
- **Undo:** select the device and remove it.

## A4. Create an everyday admin user

**Why:** root should only be used for billing and emergencies.

### Let admin users see billing

1. Still signed in as root, click your name in the top-right corner, then **Account**.
2. Scroll to **IAM User and Role Access to Billing Information** and click **Edit**.
3. Tick **Activate IAM Access** and click **Update**.

### Create the user

4. In the top search bar, type `IAM` and click **IAM**.
5. In the left menu, click **Users**. You should see `github-actions-e-portfolio-deployer`.
   **Leave it alone:** GitHub uses it to deploy your site.
6. Click **Create user**.
7. For **User name**, type `alex-admin`.
8. Tick **Provide user access to the AWS Management Console**.
9. If asked what kind of user, choose **I want to create an IAM user**, not Identity Center.
10. Choose **Custom password**. Enter a new, long password and save it in your password manager.
11. Untick **Users must create a new password at next sign-in**, since it's already yours. Click
    **Next**.
12. Choose **Attach policies directly**.
13. In the policy search box, type `AdministratorAccess`.
14. Tick the one named exactly **AdministratorAccess**, not the versions with extra words such as
    Amplify. Click **Next**.
15. Check that it shows `alex-admin` and `AdministratorAccess`. Click **Create user**.
16. Copy the **Console sign-in URL** into your password manager. It contains your account number,
    so don't post it publicly.

### Add MFA to the user

17. Return to the list and click `alex-admin`.
18. Click the **Security credentials** tab.
19. Under **Multi-factor authentication (MFA)**, click **Assign MFA device**.
20. Repeat A3 steps 4 to 8 with the device name `alex-phone-admin`. It appears in your
    authenticator app as a second, separate entry.
21. On this tab, **don't** create an access key. None is needed.

### Switch to it

22. Click your name in the top-right corner, then **Sign out**.
23. Open the sign-in URL from step 16. Sign in as `alex-admin` with its MFA code.

- **You should see:** `alex-admin @ ...` in the top-right corner.
- **If you can't create a console user, or it says to invite team members:** your account uses
  AWS's newer setup. Stop and tell me.
- **If sign-in fails:** check that you chose IAM user sign-in and typed `alex-admin`, not an email.
- **Undo:** sign in as root, then go to IAM > Users, select `alex-admin`, and delete it.

## A5. Connect the AWS command line

**Why:** Part C runs commands from your PC. This uses a browser sign-in, so no access key is stored.
It is saved under its own name, `evan-site`, so any existing AWS setup on your PC is untouched.

1. Stay signed in to AWS in your browser as `alex-admin`.
2. Press the Windows key, type `PowerShell`, and open it.
3. Check the version:

   ```powershell
   aws --version
   ```

   It should start with `aws-cli/2.` and be 2.32.0 or higher. Yours was 2.38.4 when checked.
4. Sign in:

   ```powershell
   aws login --profile evan-site
   ```

5. If it asks for `AWS Region`, type `us-east-1` and press Enter.
6. A browser page opens. Select the `alex-admin` session and allow it. If no page opens, copy the
   address shown in PowerShell into your browser.
7. Return to PowerShell and wait for it to finish.
8. Confirm who you are:

   ```powershell
   aws sts get-caller-identity --profile evan-site --query Arn --output text
   ```

- **You should see:** a line ending in `user/alex-admin`. The long number in it is your account
  number, so send me only the ending.
- **If it ends in `:root`:** run `aws logout --profile evan-site`, sign out of root in the
  browser, sign in as `alex-admin`, and repeat from step 4.
- **If it asks whether to overwrite:** type `n` and tell me.
- **If it says access denied:** tell me the exact message without the account number.
- **Know:** sign-in lasts up to 12 hours. Repeat step 4 whenever it expires.
- **Undo:** `aws logout --profile evan-site`

## A6. Check the CloudFront settings (look only)

1. In the AWS console as `alex-admin`, type `CloudFront` in the top search bar and click it.
2. Click **Distributions** in the left menu.
3. Click the ID of the distribution whose alternate domain names include `evanlitchfield.com`.
4. On the **General** tab, look for a pricing plan. Write down what it says, such as pay-as-you-go
   or Free. If nothing is shown, write "not shown".
5. Click the **Security** tab. Write down whether AWS WAF or security protections are enabled.
6. Leave without clicking Edit or Save on anything.

- **Why:** WAF on a pay-as-you-go distribution is billed every month.

## Send me this after Part A

It contains nothing secret.

```text
A3 root MFA on (yes/no), root access keys (none/exist):
A4 alex-admin created with MFA (yes/no):
A5 the ending after "user/":
A6 pricing plan:
A6 WAF (enabled/disabled):
```
