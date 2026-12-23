# AWS setup guide

This repository is public. **Never put passwords, access keys, account numbers, or email
addresses in this file or anywhere else in the repository.**

| Part | When | Status |
|---|---|---|
| A. Account safety | A3 to A6 before Part B | Below. A1 deferred, A2 already done |
| B. Get ready, C. Create the backend, D. Connect GitHub | Phase 3 | Below |
| E. Contact form and email | Phase 5 | Below |
| F. Friendly Fire game files | Phase 6, once the game is done | Below |
| G. Maintenance and recovery | When needed | Below |

**If your screen doesn't match a step, stop and ask.** AWS renames and moves things often. Nothing
in Part A is urgent enough to guess. If you send a screenshot, hide the account number and any
QR code or key.

---

# Part A: Account safety

Nothing in this part changes the website. Allow about 30 minutes for A3 to A6. You need:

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

---

# Part B: Get ready

Parts B to D take about an hour, some of it waiting. Finish A3 to A6 first.

**What you are about to create:** admin, media, and Friendly Fire web addresses, private storage
for Evan's content, the admin login, and a small API. Your existing website bucket, its CloudFront
distribution, and your existing DNS records are **not** changed.

**Expected cost:** normally under $1.50 a month on top of what you pay now, usually much less.

## B1. Get the Phase 3 code onto main

1. Push the Phase 3 branch, open the pull request, and wait for the checks to pass.
2. Merge it.
3. On GitHub, click **Actions** and wait for the newest run to show a green tick.
4. In the VS Code terminal, run:

   ```powershell
   git switch main
   git pull
   npm ci
   ```

- **You should see:** `found 0 vulnerabilities`, and the live website looking the same as before.
- **If `git switch` refuses because of local changes:** stop and tell me what it lists.

## B2. Sign in to AWS from your PC

1. In the VS Code terminal, run:

   ```powershell
   aws login --profile evan-site
   aws sts get-caller-identity --profile evan-site --query Arn --output text
   ```

2. If a browser page opens, choose `alex-admin`.

- **You should see:** a line ending in `user/alex-admin`.
- **If it ends in anything else:** go back to A5.

There are no IDs to copy. The script in Part C finds your hosted zone and certificate itself.

---

# Part C: Create the backend

## C1. Run the deploy script

1. In the VS Code terminal, run:

   ```powershell
   npm run deploy:backend
   ```

2. It shows `Signed in as alex-admin`. If it shows another name, press `Ctrl + C`.
3. At `GitHub deployer user name`, press **Enter** to accept the name in brackets. If your deployer
   user has another name, type that instead.
4. At `A private bucket is needed`, type `yes` and press Enter. You're asked only the first time.
5. Wait a minute or two while it works out the changes. **Nothing but that bucket exists yet.**

## C2. Check the list before agreeing

It lists about 40 changes.

1. Every line should begin with **Add**. This is the first run, so nothing should say Modify or
   Remove.
2. No line should say `STOP`.
3. If both are true, type `yes` and press Enter. Otherwise type `no`, and send me the list.

- **If you type anything other than `yes`:** it discards the list and changes nothing.

## C3. Wait

It takes about 5 to 15 minutes. Leave the window open and keep your PC awake.

- **You should see:** `Done.`, then a list headed `GitHub variables for part D`. Keep it open.
- **If you close the window by accident:** AWS carries on. Wait 15 minutes, then run
  `npm run deploy:backend` again. It prints the list if everything is already up to date.

### If it fails

It prints what failed. Send me those lines **with any 12-digit account number removed**. AWS
automatically undoes a failed first attempt. Common causes:

| Message contains | Meaning | What to do |
|---|---|---|
| `AccessDenied` or `not authorized` | Wrong sign-in or missing permission | Redo B2; check A4 step 14 |
| `token has expired` | The sign-in timed out | Run `aws login --profile evan-site` again |
| `CNAMEAlreadyExists` | An address is used by another distribution | Stop and send it to me |
| `already exists` for a DNS record | That record was made by hand | Stop and send it to me |
| `must be verified` or mentions your account or plan | AWS is limiting the account | Stop and send it to me |
| `ROLLBACK_COMPLETE`, or the script says it must be cleared | The first attempt was undone | Do the steps below |

**Clearing a failed first attempt.** Only do this if the script told you to, and only if Part C has
**never** succeeded:

```powershell
aws cloudformation delete-stack --stack-name evan-site --profile evan-site --region us-east-1
aws cloudformation wait stack-delete-complete --stack-name evan-site --profile evan-site --region us-east-1
```

Then run `npm run deploy:backend` again.

## C4. Check it before connecting the website

1. Wait about 5 minutes for the new addresses to spread.
2. Run this:

   ```powershell
   curl.exe -s -o NUL -w "%{http_code}`n" https://media.evanlitchfield.com/content/home.json
   curl.exe -s -o NUL -w "%{http_code}`n" https://media.evanlitchfield.com/
   ```

- **You should see:** `404` twice. That is correct: it works, and nothing has been saved yet.
- **If you see `000`:** the address isn't ready. Wait 10 more minutes.
- **If you see `403` or anything else:** **don't start Part D**, because the live site would show
  an error instead of its pages. Tell me the number.

---

# Part D: Connect GitHub and log in

## D1. Add the variables

1. Go to your repository on GitHub and click **Settings**.
2. In the left menu, click **Secrets and variables**, then **Actions**.
3. Click the **Variables** tab. **Not** the Secrets tab: leave your four secrets alone.
4. Click **New repository variable**.
5. Copy the first name and value from the list in your terminal. Check there are no spaces before
   or after. Click **Add variable**.
6. Repeat until all 8 are added:

   | Name | Its value looks like |
   |---|---|
   | `ADMIN_S3_BUCKET` | `evan-site-adminbucket-...` |
   | `ADMIN_DISTRIBUTION_ID` | `E` followed by letters and numbers |
   | `FRIENDLYFIRE_S3_BUCKET` | `evan-site-friendlyfirebucket-...` |
   | `FRIENDLYFIRE_DISTRIBUTION_ID` | `E` followed by letters and numbers |
   | `VITE_MEDIA_URL` | `https://media.evanlitchfield.com` |
   | `VITE_API_URL` | `https://....execute-api.us-east-1.amazonaws.com` |
   | `VITE_USER_POOL_ID` | `us-east-1_...` |
   | `VITE_USER_POOL_CLIENT_ID` | Letters and numbers |

- **You should see:** 8 variables in the list.
- **Undo:** delete a variable with the bin icon beside it.

## D2. Deploy again so the sites use them

1. On GitHub, click **Actions**.
2. Click the newest run on `main`.
3. Click **Re-run all jobs**, then confirm.
4. Wait for a green tick.
5. Open the run's **deploy** job. **Deploy admin** and **Deploy Friendly Fire** should have run
   instead of being skipped.

- **You should see:** <https://evanlitchfield.com> unchanged, a sign-in page at
  <https://admin.evanlitchfield.com>, and "coming soon" at <https://friendlyfire.evanlitchfield.com>.
- **If the main site shows "couldn't be loaded":** delete the `VITE_MEDIA_URL` variable, re-run all
  jobs to put it back as it was, and tell me.
- **If Deploy admin fails with `AccessDenied`:** check that the deployer name in C1 was right, and
  tell me.

## D3. Create the two owner logins

Do this once for yourself, then again for Evan. Use each person's real email.

1. In the VS Code terminal, run these two lines. They look up the user pool ID, so there's nothing
   to copy:

   ```powershell
   $pool = aws cloudformation describe-stacks --stack-name evan-site --query "Stacks[0].Outputs[?OutputKey=='VITEUSERPOOLID'].OutputValue" --output text --profile evan-site --region us-east-1
   $pool
   ```

   - **You should see:** one line starting with `us-east-1_`, followed by letters and numbers.
   - **If it's empty or shows an error:** run `aws login --profile evan-site` and try again.

2. Run this and type the email when asked:

   ```powershell
   $email = (Read-Host "Email").Trim().ToLower()
   ```

3. Run these two commands:

   ```powershell
   aws cognito-idp admin-create-user --user-pool-id $pool --username $email --user-attributes "Name=email,Value=$email" "Name=email_verified,Value=true" --desired-delivery-mediums EMAIL --query User.UserStatus --output text --profile evan-site --region us-east-1
   aws cognito-idp admin-add-user-to-group --user-pool-id $pool --username $email --group-name owners --profile evan-site --region us-east-1
   ```

4. Repeat steps 2 and 3 for Evan.

- **You should see:** `FORCE_CHANGE_PASSWORD` from the first command and nothing from the second.
- **If it says `UsernameExistsException`:** that person already has a login. Run only the second
  command.

## D4. Log in

1. Find the email titled **Your evanlitchfield.com admin login**. Check spam. It may come from
   `no-reply@verificationemail.com`, which is AWS.
2. Go to <https://admin.evanlitchfield.com> and sign in with the temporary password.
3. Choose a password: at least 12 characters, with an uppercase letter, a lowercase letter, and a
   number.

- **You should see:** "You're signed in" with your email and `(owner)`.
- **If the email never arrives:** repeat the first D3 command with
  `--message-action RESEND` added before `--query`.
- **If it says the account no longer has access:** run the second D3 command again.
- **If it says it couldn't reach the server:** check `VITE_API_URL` in D1, then tell me.

Temporary passwords expire after 7 days. Evan should do this within that time.

## Send me this after Part D

```text
C  finished (yes/no):
C4 the two numbers:
D1 all 8 variables added (yes/no):
D2 both new deploy steps ran (yes/no):
D4 you can log in as owner (yes/no):
D4 Evan can log in as owner (yes/no):
```

---

# Part E: Contact form and email

This sets up the bot check (Cloudflare Turnstile), the inbox, and the email to Evan. Allow about
45 minutes. **Evan has to click a link in an email during E5**, so pick a time he can do that.

**What it creates:** a messages table, permission for AWS to send email as
`contact@evanlitchfield.com`, four new DNS records for that email, and a public `/contact` address
on the API. Your existing website, DNS records, and logins are not changed.

**Expected cost:** a few cents a month at most. Turnstile is free.

Until E6 is finished, the Contact page shows "The contact form isn't available yet." That's
expected.

## E1. Get the Phase 5 code onto main - Done

1. Push the Phase 5 branch, open the pull request, and wait for the checks to pass.
2. Merge it.
3. On GitHub, click **Actions** and wait for the newest run on `main` to show a green tick.
4. In the VS Code terminal, run:

   ```powershell
   git switch main
   git pull
   npm ci
   ```

- **You should see:** `found 0 vulnerabilities`. On <https://evanlitchfield.com>, the footer now has
  **Contact**, and that page says the form isn't available yet.
- **If `git switch` refuses because of local changes:** stop and tell me what it lists.

## E2. Create the Turnstile widget in Cloudflare - Done

1. Go to <https://dash.cloudflare.com/sign-up> and create a free account. If you already have one,
   sign in at <https://dash.cloudflare.com> instead.
   - Use your own email. Cloudflare sends a confirmation email; click its link.
   - **Don't add a website or domain** if Cloudflare offers to. Your DNS stays on AWS, and
     Turnstile doesn't need it.
2. In the left menu, click **Turnstile**. In some accounts it's under **Application security** >
   **Turnstile**. If you can't find it, type `Turnstile` in the search box at the top.
3. Click **Add widget**.
4. Fill in the page:

   | Field | Value |
   |---|---|
   | Widget name | `evanlitchfield.com contact` |
   | Hostname management | Click **Add hostnames**, type `evanlitchfield.com`, click **Add**. Then add `www.evanlitchfield.com` the same way |
   | Widget mode | **Managed** |
   | Pre-clearance | **No** |

   If you had to pick hostnames from a list, close it with the **Add** or **Done** button so both
   names show on the form.
5. Click **Create**.
6. Two keys are shown:
   - **Site Key**: public. You'll put it into GitHub in E6.
   - **Secret Key**: keep it private. You'll put it into AWS in E3, and nowhere else.

   Leave this page open, or come back later via **Turnstile** > the widget > **Settings**.

- **Never** paste the Secret Key into a chat, a file in the repository, or GitHub.
- **If it asks for a plan or payment:** Turnstile is free. Choose **Free**, and tell me if there is
  no free choice.
- **Undo:** Turnstile > the widget > **Delete**.

## E3. Store the secret key in AWS - Done

1. Sign in to the AWS console as `alex-admin`.
2. In the top-right corner, check that the region says **N. Virginia** (us-east-1). If not, click
   it and choose **US East (N. Virginia)**.
3. In the top search bar, type `Parameter Store` and click **Parameter Store** (part of Systems
   Manager).
4. Click **Create parameter**.
5. Fill in the page:

   | Field | Value |
   |---|---|
   | Name | `/evan-site/turnstile-secret` (exactly, with both slashes) |
   | Description | `Cloudflare Turnstile secret for the contact form` |
   | Tier | **Standard** |
   | Type | **SecureString** |
   | KMS key source | **My current account** |
   | KMS Key ID | `alias/aws/ssm` (the default) |
   | Value | Paste the **Secret Key** from E2. Check there are no spaces before or after |

6. Click **Create parameter**.

- **You should see:** `/evan-site/turnstile-secret` in the list, with type `SecureString`.
- **Cost:** free. Standard parameters and the `aws/ssm` key cost nothing.
- **If you pasted the wrong value:** click the parameter, click **Edit**, paste the right one, and
  click **Save changes**. It takes effect on the next message.
- **Undo:** select it and click **Delete**.

## E4. Update the backend - Done

1. In the VS Code terminal, run:

   ```powershell
   aws login --profile evan-site
   npm run deploy:backend
   ```

2. It shows `Signed in as alex-admin`. If not, press `Ctrl + C`.
3. At `Email that contact messages go to (Evan's)`, type **Evan's** email address and press Enter.
   It's asked only once and is saved in a file that git ignores, never in the repository. AWS sends
   a verification email to this address in a moment.
4. Wait for the list of changes, then check it:

   | Lines starting with | Should name |
   |---|---|
   | **Add** (8) | `MessagesTable`, `MailDomain`, `MailDkim1`, `MailDkim2`, `MailDkim3`, `MailDmarc`, `MailRecipient`, `ApiContactRoute` |
   | **Modify** | `ApiRole`, `ApiFunction`, `Api`, and `ApiStage`. These change in place |

   No line should say `Remove` or `STOP`. Another **Modify** line without a note is also fine.
5. If it matches, type `yes` and press Enter. Otherwise type `no` and send me the list.
6. Wait about 2 to 5 minutes for `Done.`

- **You should see:** `Done.` and the same GitHub variables as in Part D. **Nothing there needs
  changing.**
- **If it fails with `already exists` for `MailDomain` or `MailRecipient`:** that email identity
  was made by hand before. Stop and send me the message.
- **If it fails for any other reason:** AWS undoes the update and the site keeps working. Send me
  the lines it prints, without account numbers.
- **Undo:** tell me, and I'll prepare a change that removes these parts.

## E5. Evan confirms his address - Done

1. Evan looks for an email from Amazon Web Services titled **Amazon Web Services – Email Address
   Verification Request in region US East (N. Virginia)**. Check spam.
2. He clicks the link in it within 24 hours. A page says the address is verified.
3. You then check both are ready. In the AWS console (N. Virginia), type `Amazon SES` in the top
   search bar and click it. Click **Identities** in the left menu.

- **You should see:** two identities, `evanlitchfield.com` (domain) and Evan's address, both with
  status **Verified**. The domain can take up to an hour; refresh the page.
- **If Evan's link expired or never arrived:** run this, type his address when asked, and he gets
  a new email:

  ```powershell
  $email = (Read-Host "Evan's email").Trim().ToLower()
  aws ses verify-email-identity --email-address $email --profile evan-site --region us-east-1
  ```

- **If the domain still isn't Verified after 3 hours:** tell me. Don't change the DNS records.
- **Know:** AWS keeps new accounts in a "sandbox" that can only email verified addresses. That's
  fine here, because the only person ever emailed is Evan. Don't request production access.

## E6. Turn on the form - Done

1. On GitHub, open the repository's **Settings** > **Secrets and variables** > **Actions** >
   **Variables** tab.
2. Click **New repository variable**.
3. Name: `VITE_TURNSTILE_SITE_KEY`. Value: the **Site Key** from E2, not the secret. Click **Add
   variable**.
4. Click **Actions**, open the newest run on `main`, click **Re-run all jobs**, and wait for a
   green tick.

- **You should see:** a Cloudflare check box on <https://evanlitchfield.com/contact>. It often
  ticks itself.
- **Undo:** delete the variable and re-run the jobs. The page goes back to "isn't available yet".

## E7. Send a test message - Done

1. On a phone or another browser, open <https://evanlitchfield.com/contact>.
2. Fill in every field with your own name and email. **Send** stays grey until every field is
   filled in and the check is passed.
3. Click **Send**.

- **You should see:**
  - "Thank you. Your message has been sent to Evan." on the page.
  - In Evan's inbox within a minute: an email from `contact@evanlitchfield.com` titled
    `Website message: ` and your subject. Check spam, and mark it **Not spam**.
  - Pressing Reply in that email addresses it to you, not to the website.
  - In admin, **Messages** on the left lists it.
- **If it says "The bot check couldn't load":** turn off any ad blocker for the page and reload.
- **If it keeps saying "The bot check expired":** the secret in E3 or the hostnames in E2 are
  probably wrong. Check both, then run the log command in G4 and send me any line containing
  `Bot check refused`.
- **If the page thanks you but no email arrives, and admin says "couldn't be emailed":** check E5
  shows both **Verified**, then send me the G4 log lines that mention `email`, without addresses.
- **If it says "couldn't be sent" every time:** send me the G4 log lines.

## Send me this after Part E

```text
E4 finished, with 8 Adds and no Remove (yes/no):
E5 both identities Verified (yes/no):
E6 Cloudflare check shows on the page (yes/no):
E7 thank-you shown / email arrived / in spam / in admin Messages:
```

---

# Part F: Put Friendly Fire on its page

This puts the game on <https://friendlyfire.evanlitchfield.com>, playable in the page, with Windows,
Mac, Linux and offline downloads under it. Allow about an hour. AWS itself doesn't change: the
storage for the game was made in Part C.

**The game never goes in GitHub.** The repository is public, so anything in it can be downloaded by
anyone, forever. Evan packages the game and hands it over on a flash drive, and the upload script sends it straight
to AWS. The `game-release` folder it uses is ignored by git.

**Expected cost:** a few cents a month to store about 400 MB. Downloads fall within CloudFront's
free 1 TB a month.

## F1. Get the Phase 6 code onto main

1. Push the Phase 6 branch, open the pull request, and wait for the checks to pass.
2. Merge it.
3. On GitHub, click **Actions** and wait for the newest run on `main` to show a green tick.
4. In the VS Code terminal, run:

   ```powershell
   git switch main
   git pull
   npm ci
   ```

- **You should see:** `found 0 vulnerabilities`. <https://friendlyfire.evanlitchfield.com> still
  says "Coming soon" in the site's dark red style.
- **If `git switch` refuses because of local changes:** stop and tell me what it lists.

## F2. Evan packages the game (on his computer)

Evan does this in the TurboWarp packager (<https://packager.turbowarp.org>) with Friendly Fire loaded.
The packager runs in his browser; the game isn't uploaded anywhere.

1. Check these settings before packaging. They stay the same while he switches Environment, so he
   only checks them once:

   | Section | Setting | Choose |
   |---|---|---|
   | Player Options | **Page title** | `Friendly Fire` |
   | Player Options | **Start project automatically instead of showing a big green flag** | **Not ticked**. Players click the green flag to start, which browsers require before a game can play sound |
   | Controls | **Show fullscreen button in controls** | Ticked |
   | Cloud Variables (only if it appears) | **Mode** | **Store in local storage**. High scores then save on each player's own computer |
   | Everything else | | Leave as it is |

2. Make five versions. For each row: choose it under **Environment**, click **Package**, wait, then
   click the **Download …** link that appears. The app versions take a minute or two each.

   | Environment | What it's for |
   |---|---|
   | **Zip (ideal for websites)** | The game played on the page. **Required** |
   | **Plain HTML (standalone, works anywhere)** | The "Play offline (HTML)" download |
   | **… Windows application (64-bit)** | The Windows download |
   | **… macOS application** | The Mac download |
   | **… Linux application (64-bit)** | The Linux download |

   The `…` in the last three is a word such as `Electron`; pick the one shown. Don't pick the
   32-bit, ARM, or "combine assets into single file" options.

3. Also save the project itself: in TurboWarp, **File** > **Save to your computer**. This `.sb3`
   file is a backup, and the upload script falls back on it for the game's screen size.
4. Copy the five downloads and the `.sb3` to the flash drive. Don't rename anything; you do that in
   F4, where it's easier to keep track.

- **You should see:** six files on the drive. The three app zips are each around 80-150 MB; the
  others are smaller.
- **If you'd rather not offer a download:** skip that Environment. Only the files you bring get a
  button. Zip is the only one that's needed.
- **If the packager shows an error about extensions:** send me the message.

## F3. Copy the files into the project

1. Plug in the flash drive.
2. In the VS Code terminal (in the project folder), run:

   ```powershell
   New-Item -ItemType Directory -Force game-release
   explorer game-release
   ```

3. A File Explorer window opens on the empty `game-release` folder. Copy all six files from the
   flash drive into it.
4. Turn on file extensions, so renaming in F4 works: in that File Explorer window click **View** >
   **Show** > **File name extensions** (Windows 11). Names now end in `.zip`, `.html` and so on.

- **You should see:** the six files in `game-release`. In VS Code's file list, the folder is greyed
  out, meaning git ignores it.
- **Undo:** delete the folder. Nothing outside your computer has changed.

## F4. Rename the files

The upload script finds each file by name. In `game-release`, right-click each file > **Rename**
(or select it and press `F2`):

| The file that is | Rename it to |
|---|---|
| The Zip version. The smallest `.zip`, and it holds a file named `index.html` | `web.zip` |
| The Plain HTML version, the only file ending in `.html` | `friendly-fire.html` |
| The Windows app. Its name usually includes `win` or `windows` | `windows.zip` |
| The Mac app. Its name usually includes `mac` | `mac.zip` |
| The Linux app. Its name usually includes `linux` | `linux.zip` |
| The project file, ending in `.sb3` | Leave its name as it is |

- **If you can't tell two zips apart:** double-click one to look inside without extracting. The
  website Zip has `index.html` near the top; the Windows app has a `.exe`; the Mac app has a folder
  ending in `.app`; the Linux app has neither.
- **If a name becomes `web.zip.zip`:** extensions were hidden when you renamed it. Turn them on
  (F3 step 4) and rename it again.

## F5. Try it on your computer

1. In `game-release`, double-click `friendly-fire.html`. It opens in your browser.
2. Click the green flag. Check that:
   - the keys work
   - the sound plays
   - the fullscreen button works (press Esc to leave)
3. Optional: right-click `windows.zip` > **Extract All**, open the new folder, and run the app.
   Windows may warn first (see F7). Delete the extracted folder afterwards.

- **If something is wrong in the game itself:** Evan fixes it in TurboWarp and packages it again
  (F2).

To see the page itself with the game, as it will look on the site:

```powershell
npm run preview:game
npm run dev:friendlyfire
```

Open <http://localhost:5175>. Press `Ctrl + C` in the terminal to stop. The download buttons show
but don't work locally.

## F6. Upload it

1. In the VS Code terminal, run:

   ```powershell
   aws login --profile evan-site
   npm run upload:game
   ```

2. It shows `Signed in as alex-admin`. If not, press `Ctrl + C`.
3. It lists what it will upload and asks `Upload? (y/n)`:

   ```text
   This will be uploaded:

     Playable game     web.zip (12.3 MB), shown at 480 x 360
     Friendly-Fire-Windows.zip  from windows.zip (92.1 MB)
     Friendly-Fire-Mac.zip      from mac.zip (98.4 MB)
     Friendly-Fire-Linux.zip    from linux.zip (95.0 MB)
     Friendly-Fire.html         from friendly-fire.html (14.5 MB)
   ```

   Your sizes will differ. "shown at" is the game's screen size: 480 x 360 for a normal Scratch
   game, or whatever size Evan set in TurboWarp.
4. Check that every version you made is listed, then type `y` and press Enter.
5. Wait. Uploading about 400 MB takes a few minutes on a typical home connection, and the window
   prints nothing while it works.

- **You should see:** `Done. Within a few minutes it is live at https://friendlyfire.evanlitchfield.com`
- **If it says a file is missing, or "web.zip has no index.html":** that file was renamed wrongly or
  made with the wrong Environment. Check it against F4 (or have Evan redo it, F2), then run `npm run upload:game` again.
- **If it says "more than one .sb3 file":** delete the old one from `game-release`.
- **If it says `ExpiredToken` or asks you to sign in:** run `aws login --profile evan-site` and try
  again.
- **If it stops partway (for example, the internet drops):** run `npm run upload:game` again. It
  starts the upload over and finishes the job.
- **Undo:** `npm run upload:game -- --remove` and type `y`. The game and downloads are deleted and the
  page goes back to "Coming soon". Your files in `game-release` are untouched.

## F7. Check it live

Wait 5 minutes, then:

1. On a computer, open <https://friendlyfire.evanlitchfield.com>. Refresh with `Ctrl + F5`.
   - The game appears under the title. Click the green flag: keys and sound work.
   - The fullscreen button fills the screen. Esc returns to the page.
2. Click each download button. Each file should download, not open in the browser.
3. On a phone, open the same address. It says "Friendly Fire is played with a keyboard. Visit this
   page on a computer to play." There's no game and there are no download buttons.

**What players see when they open a download.** This is normal for games from small makers; only a
paid code-signing certificate removes it.

- **Windows:** "Windows protected your PC". Click **More info** > **Run anyway**.
- **Mac:** a message that Apple couldn't check the app. Click **Done**. Then go to **System
  Settings** > **Privacy & Security**, scroll down to the message about Friendly Fire, click **Open
  Anyway**, and enter the Mac's password. This only has to be done once.
- **Linux:** players unzip it and run the file named after the game.
- **Offline HTML:** no warnings. It opens in any browser, even without internet.

If a Mac says the app "is damaged", that's macOS's strictest rule for unsigned apps. Those players
can use the offline HTML version instead.

## Updating the game later - Game last updated 12/22/2026

1. Delete everything in `game-release`.
2. Evan packages the new version (F2).
3. Repeat F3 to F7.

The new upload replaces the old one, and downloads you no longer offer are removed.

## Send me this after Part F

```text
F6 finished with "Done" (yes/no):
F6 "shown at" size:
F7 game plays with keys and sound / fullscreen works:
F7 downloads that worked (Windows, Mac, Linux, HTML):
F7 phone shows the keyboard notice (yes/no):
```

---

# Part G: Maintenance and recovery

Run `aws login --profile evan-site` first for everything here.

## G1. Update the backend after a code change

Run `npm run deploy:backend` from an up-to-date `main`. Read the list of changes. If any line says
`STOP` or `Remove`, type `no` and ask me.

## G2. Get back an earlier version of a page

Old versions are kept for 90 days. Pages are `home`, `about`, `resume`, `tapes`, and `gallery`.

1. Look up the media bucket, and set the page (change `about` to the page you want):

   ```powershell
   $bucket = aws cloudformation describe-stacks --stack-name evan-site --query "Stacks[0].Outputs[?OutputKey=='MediaBucketName'].OutputValue" --output text --profile evan-site --region us-east-1
   $bucket
   $page = "about"
   ```

   You should see one line starting with `evan-site-mediabucket-`.

2. List the saved versions:

   ```powershell
   aws s3api list-object-versions --bucket $bucket --prefix "content/$page.json" --query "Versions[].[LastModified,VersionId,IsLatest]" --output table --profile evan-site --region us-east-1
   ```

3. Times are in UTC. Copy the `VersionId` you want and paste it between the quotes on the first
   line below, in place of `PASTE-VERSION-ID-HERE`, before running:

   ```powershell
   $version = "PASTE-VERSION-ID-HERE"
   aws s3api copy-object --bucket $bucket --key "content/$page.json" --copy-source "$bucket/content/$page.json?versionId=$version" --profile evan-site --region us-east-1
   ```

- **You should see:** the old content after refreshing the website.
- **Undo:** repeat with a different version. Restoring never deletes the others.
- **If a photo or PDF is missing afterward:** it was deleted when it was replaced, and can be
  recovered for 90 days. Tell me which page.

## G3. Someone can't log in

- **Forgot the password:** use **Forgot your password?** on the sign-in page.
- **Never signed in, and the temporary password expired:** resend the invitation, as in D4.
- **Locked out after many wrong tries:** wait an hour.

## G4. See errors from the API

```powershell
aws logs tail /aws/lambda/evan-site-api --since 1h --profile evan-site --region us-east-1
```

Remove email addresses and account numbers before sending me anything from it.

## G5. Check the cost each month

1. Open **Billing and Cost Management** > **Bills**.
2. Compare the total with last month. Tell me if it is above $3.

## G6. Remove everything

Don't delete the stack yourself: storage and logins are deliberately kept when it is deleted, and
the DNS and website steps have to happen in order. Ask me for a removal plan first.
