# Supabase Auth Email Templates

This directory contains stylized, professional HTML email templates for your Supabase Authentication service. The templates are designed with a modern card layout, typography matching the app's clean aesthetics, clear call-to-actions, and full responsiveness on mobile devices.

## Available Templates

| File | Template Type | Accent Color | Purpose |
| :--- | :--- | :--- | :--- |
| [`confirm-signup.html`](./confirm-signup.html) | **Confirm Signup** | Green (`#22c55e`) | Sent to new users to verify their email address. |
| [`reset-password.html`](./reset-password.html) | **Reset Password** | Red (`#ef4444`) | Sent when a user requests a password reset. |
| [`magic-link.html`](./magic-link.html) | **Magic Link** | Green (`#22c55e`) | Sent for passwordless login. |
| [`change-email.html`](./change-email.html) | **Change Email Address** | Yellow (`#f59e0b`) | Sent to verify a new email address change. |
| [`invite-user.html`](./invite-user.html) | **Invite User** | Blue (`#3b82f6`) | Sent when inviting a new user. |

---

## How to Set Up in Hosted Supabase

Since your Supabase project is hosted on Supabase Cloud, follow these steps to load these templates:

1. **Open the Supabase Dashboard:** Go to [database.supabase.com](https://database.supabase.com/) and open your project (`yyrsmxjdktefiosunqon`).
2. **Navigate to Auth Templates:**
   * Go to **Authentication** (in the left sidebar).
   * Click on **Templates** under the Auth section.
3. **Apply the Templates:**
   * Click on the template tab you want to configure (e.g., **Confirm signup**).
   * **Subject:** You can keep the default subject or make it professional (e.g., `Confirm your registration with Landlord Portal`).
   * **Body (HTML):** Open the corresponding `.html` file from this folder, copy its contents, and paste it into the body input field.
4. **Save Changes:** Click **Save** at the bottom of the page.

---

## Customizing Brand and Colors

If you wish to customize these templates further (e.g., change the app name or colors):
* **App Name:** Replace all instances of `Landlord Portal` in the HTML files with your custom brand name.
* **Colors:** Change the hexadecimal colors (e.g., `#22c55e` for green, `#ef4444` for red) to match your custom design system color guidelines.
