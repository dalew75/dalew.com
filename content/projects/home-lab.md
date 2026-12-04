---
title: My home-built AI helpers
icon: 🤖
blurb: The little systems that run my day: a voice assistant, a private AI gateway, alerts that talk, and an auditor that checks nothing private leaks out.
status: Running daily
state: live
kind: ai
featured: true
tags: AI agents, automation, privacy, NATS
order: 2
repo: voice-suite
---
## The idea
I wanted one assistant that knows my day, talks to me, and keeps my private data at home. So I built it out of small services that talk to each other.

## What I built
- **A voice assistant** with speech-to-text and natural text-to-speech voices, so alerts and answers are spoken out loud.
- **A private AI gateway** that picks a model for each job and keeps private text on hardware I control.
- **A message bus (NATS)** that lets dozens of small services share events without knowing about each other.
- **An audit desk** that checks each service's privacy claims against its code, so I know what leaves the house.
- **A dashboard portal** to see and deploy all of it.

## What I learned
Small services with clear contracts beat one big app. Each one owns its job, publishes results, and can be swapped without breaking the rest.

## Stack
Node.js, TypeScript, NATS, local and rented GPUs for AI models, Docker.
