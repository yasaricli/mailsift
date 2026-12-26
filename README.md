<h1><img src="app/icon.svg" alt="" width="32" align="top"> Mailsift</h1>

Your inbox, sifted. Mailsift reads new mail, throws out the ads and newsletters, files the invoices and adds them up, and leaves the rest alone. It runs on your own machine and talks to Gmail (or any IMAP server) with an app password.

[See what it looks like](https://yasaricli.github.io/mailsift/)

![Mailsift's Today page](docs/today.png)

<sub>The mail in the screenshots is made up.</sub>

## What it does

- **Sorts every new mail** into ad, newsletter, notification, invoice, personal or other
- **Acts on it**: keep, archive or trash, per kind. Trash in Gmail keeps mail for 30 days, so everything can be undone
- **Practice mode first**: it decides, you look, nothing in your mailbox moves until you say so
- **Invoices added up**: amount and vendor read from the mail, totals by month, and the bills that look like subscriptions with when the next one is due
- **Never trashes an invoice**: a mail that names an invoice, receipt or statement in its subject can only be kept or archived, and gets an `Invoices` label in Gmail
- **Learns from you**: correct a mail, tick "always for this sender" and it becomes a rule
- **Rules** for a sender, a domain or a word in the subject
- **AI optional**: mails that don't give themselves away can be asked to any OpenAI-compatible endpoint (Ollama, llama.cpp, LiteLLM, OpenAI). Without one it goes by Gmail's own categories, unsubscribe links and no-reply senders
- Live updates, light and dark theme, English and Turkish

![Invoices by month and subscriptions](docs/invoices.png)

## How it decides

1. A **rule** that fits the mail wins.
2. Clear **signals** come next: an invoice word in the subject, Gmail's Promotions category.
3. If neither is sure and an **AI** is set up, it is asked. Only the sender, the subject and the first 1500 characters are sent.
4. Otherwise the softer signals decide: an unsubscribe link means newsletter, a no-reply sender means notification, anything else is left as personal.

## Run it with Docker

You need [Docker](https://docs.docker.com/get-docker/).

```bash
git clone https://github.com/yasaricli/mailsift.git
cd mailsift
echo "SECRET_KEY=$(openssl rand -hex 32)" > .env
docker compose up -d
```

Open <http://localhost:4500>. Compose starts MongoDB next to it and uses the [`yasaricli/mailsift`](https://hub.docker.com/r/yasaricli/mailsift) image, which runs on Intel, AMD and ARM, so also on a Raspberry Pi or a Mac.

`SECRET_KEY` encrypts the app passwords and the AI key in the database. Keep it: with a new one you connect the inboxes again.

| | |
|---|---|
| Logs | `docker compose logs -f app` |
| Stop | `docker compose stop` |
| Update | `docker compose pull && docker compose up -d` |

> [!WARNING]
> Mailsift has no login, so it only listens on your own computer. Put it behind something with a password, or a private network like Tailscale, before you open it to anything else.

## Connect Gmail

1. Turn on [2-step verification](https://myaccount.google.com/signinoptions/two-step-verification) if it isn't on.
2. Make an [app password](https://myaccount.google.com/apppasswords) and call it Mailsift.
3. In Mailsift: **Connect an inbox**, your address, that password, and how far back to start.

Other mail providers work the same way with their IMAP server and an app password.

## Run it from the code

You need Node.js 22 or newer and MongoDB.

```bash
git clone https://github.com/yasaricli/mailsift.git
cd mailsift
npm install
cp .env.example .env   # fill in SECRET_KEY
npm run build
npm start
```

For development use `npm run dev`. `npm test` runs the tests, and `npm run demo` fills the dashboard with made-up mail so you can look around without a real inbox.

## Good to know

- Inboxes are checked every 15 minutes by default, and right away with the button at the top.
- A first sync can find thousands of mails; it goes through them 100 at a time, oldest first, and picks up where it stopped.
- Only what Mailsift decided is kept in its database: sender, subject, a short snippet, the kind and the invoice amount. The mail itself stays in your mailbox.
- Disconnecting an inbox removes what Mailsift knew about it and leaves the mailbox as it is.

## Built with

Next.js, React, zustand, socket.io, SCSS modules, MongoDB, [ImapFlow](https://github.com/postalsys/imapflow) and [mailparser](https://github.com/nodemailer/mailparser).
