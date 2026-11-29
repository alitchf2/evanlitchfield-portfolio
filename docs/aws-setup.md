# AWS setup guide

This repository is public. **Never put passwords, access keys, account numbers, or email
addresses in this file or anywhere else in the repository.**

| Part | When | Status |
|---|---|---|
| A. Account safety | Now | Below |
| B. Gather values, C. Deploy backend, D. Connect GitHub | Phase 3 | Not written yet |
| E. Contact form and email | Phase 5 | Not written yet |
| F. Friendly Fire game files | Phase 6, once the game is done | Not written yet |
| G. Maintenance and recovery | Phase 3 | Not written yet |

Each step lists what to do, what you should see, and how to undo it. AWS moves and renames
buttons often. If a label differs, use the search bar at the top of the console; if you are
unsure, stop and send a description or a screenshot with the account number hidden.

---

## Part A: Account safety

Nothing in this part changes the website.

### A1. Move off the Free plan before it expires

The Free plan ends 6 months after sign-up, or sooner if its credits run out. If the account is
not upgraded within 90 days after that, AWS permanently erases it, including the website.

1. **Where:** sign in as the root user at <https://console.aws.amazon.com>. Search for
   **Billing and Cost Management** and open it.
2. **Do:** find the Free Tier or account plan panel on the Billing home page. Write down the
   plan name, its end date, and your remaining credits.
3. **Do:** choose **Upgrade plan** and confirm. You can wait until closer to the end date, but
   upgrade before part C so nothing is interrupted mid-setup.

- **You should see:** the account listed as being on the Paid plan. Unused credits stay usable
  until 12 months after sign-up.
- **If there is no plan panel:** the account is probably already on the Paid plan. Confirm it
  with me before moving on.
- **Undo:** an upgrade can't be reversed. It costs nothing by itself; you pay only for use
  beyond your credits.
- **Do not** create or join an AWS Organization. That ends the credits immediately.

### A2. Get an email if costs rise

1. **Where:** Billing and Cost Management > **Budgets** > **Create budget**.
2. **Do:** choose **Customize (advanced)** > **Cost budget**. Set Period to Monthly, choose a
   recurring, fixed budget, and enter `5.00`.
3. **Do:** add three alert thresholds on **Actual** cost, at 50%, 80%, and 100%. Enter your
   email for each.
4. **Do:** finish with **Create budget**. Don't attach any actions.

- **You should see:** the budget in the list with a $5.00 amount.
- **Know:** a budget only sends email. It doesn't stop spending, and cost data can lag by
  several hours or more.
- **Undo:** select the budget > **Delete**.

### A3. Protect the root user

1. **Where:** signed in as root, account menu (top right) > **Security credentials**.
2. **Do:** under **Multi-factor authentication (MFA)**, if nothing is listed, choose **Assign
   MFA device** and set up an authenticator app or passkey.
3. **Do:** check **Access keys** on the same page. There should be none.

- **If a root access key exists:** don't delete it yet. Tell me, so we can first check whether
  anything uses it.

### A4. Create an everyday admin user

Root should only be used for billing and emergencies.

1. **Where:** **IAM** > **Users** > **Create user**.
2. **Do:** name it (for example `alex-admin`) and select **Provide user access to the AWS
   Management Console**. If asked for a user type, choose an IAM user. Set a strong password.
3. **Do:** on the permissions page, choose **Attach policies directly** and select
   **AdministratorAccess**. Create the user and save the sign-in link.
4. **Do:** open the user > **Security credentials** > **Assign MFA device**.
5. **Do:** sign out of root and sign in with the new user's link.

- **You should see:** the new user's name in the account menu.
- **Leave alone:** `github-actions-e-portfolio-deployer`. GitHub uses it to deploy.
- **Undo:** as root, delete the new user in IAM.

### A5. Connect the AWS command line

This uses a browser sign-in, so there is no access key to store or leak.

1. **Where:** a new PowerShell window.
2. **Do:** run the following. If asked for a region, enter `us-east-1`.

   ```powershell
   aws login
   aws sts get-caller-identity --query Arn --output text
   ```

3. **Do:** in the browser window that opens, sign in as the user from A4.

- **You should see:** a line ending in `user/alex-admin` (or the name you chose).
- **If it ends in `:root`:** run `aws logout`, then repeat while signed in as the A4 user.
- **If it ends in `github-actions-e-portfolio-deployer`:** that key is saved on this PC. Tell me
  before changing anything.
- **Undo:** `aws logout`.

### A6. Check the existing CloudFront settings (change nothing)

1. **Where:** **CloudFront** > **Distributions** > open the evanlitchfield.com one.
2. **Do:** on **General**, note the pricing plan (pay-as-you-go, or a flat-rate plan such as
   Free).
3. **Do:** on **Security**, note whether AWS WAF protections are enabled.

- **Why:** WAF on a pay-as-you-go distribution is billed every month.

### What to send me after part A

Copy this and fill it in. It contains nothing secret.

```text
A1 plan and end date:
A1 upgraded yet (yes/no):
A2 budget created (yes/no):
A3 root MFA on, root access keys (none/exist):
A4 admin user created with MFA (yes/no):
A5 the end of the line, after "user/":
A6 pricing plan:
A6 WAF (enabled/disabled):
```
