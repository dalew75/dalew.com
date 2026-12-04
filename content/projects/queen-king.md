---
title: Queen & King
icon: 🏐
blurb: A phone-friendly scorer for mixed-doubles Queen & King tournaments. It replaced a shared spreadsheet with pools, rotations, playoffs and undo.
status: Used at real tournaments
state: live
kind: apps
featured: true
tags: web app, volleyball, mobile
order: 3
repo: queen-king
link: https://queenking.devheap.com
linkLabel: Open Queen & King
---
## The idea
Our Queen & King tournaments ran on a shared Google Sheet that broke whenever two people typed at once. I turned it into an app.

## What I built
- **Pool play:** courts of up to 5 Queens and 5 Kings, using the same rotations as the sheet. Later pools reshuffle players so they meet new people.
- **Playoffs:** the top players per side move up to semifinals and a final, automatically.
- **Scores from anyone:** anyone with the event link can enter a score. Every change is logged and can be undone.

## Stack
Node.js, mobile-first web app, change log with undo.
