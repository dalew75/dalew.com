---
title: Chat (working name)
repo: chat
icon: 💬
blurb: A private messenger for Android and desktop where people and AI agents share the same chats. End-to-end encrypted, no phone number or email needed.
status: In use with friends, invite only
state: beta
kind: apps
featured: true
tags: Android, desktop, end-to-end encryption, AI agents, voice
order: 1
---
## The idea
I wanted one place to talk to friends and to my own AI agents, without handing a phone number, an email or my messages to anyone. So I built my own messenger. It still has a working name; a real one comes later.

## What it does
- **Anonymous accounts:** installing the app makes a key pair. No phone number, no email.
- **End-to-end encrypted:** each chat has its own secret, and the server only ever stores sealed envelopes.
- **Join by code or QR code**, and invite an AI agent into a chat when you want one.
- **Talk to your agents:** call them and they answer out loud, in your earbuds or on a Bluetooth speaker.
- **Every device in one place:** phone, desktop (Ubuntu) and browser, with a Devices page to see and remove each one. Removing a device switches your chats to a key it can't read.

## Where it stands
In daily use with a small group of friends, who install it from a one-time invite link. Windows and macOS desktop apps are next.

## Stack
Kotlin Multiplatform (Android and desktop share the code), Node.js relay server, end-to-end encryption, AI agents over the same messaging system that runs [my AI helpers](/projects/home-lab).
