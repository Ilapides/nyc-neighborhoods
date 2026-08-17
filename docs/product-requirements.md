# Product requirements

## Vision

A geography-learning game, scoped narrowly to NYC neighborhoods, that
builds a real spatial mental map of the city — "I can look at a point on a
map and know approximately where I am." Modeled on the interaction loop of
world-geography trainer apps, applied to NYC instead of countries.

## Non-goals (MVP)

- Not a general NYC trivia app (no subway stations, landmarks-as-trivia,
  history questions, etc. in MVP — see roadmap for future content modules).
- Not account-gated. No login required to play.
- Not dependent on a live backend for core gameplay.
- Not attempting all five boroughs' full neighborhood granularity on day
  one if that compromises quality — a curated, well-tested subset beats a
  sloppy complete set (see MVP definition).

## Primary user

Someone who lives in, is moving to, or is simply curious about NYC and
wants to build real spatial intuition — "where is this relative to
everything else" — through short, repeatable, low-friction sessions.

## Core loop

`question → answer → immediate visual feedback → brief geographic
explanation → next question`, playable in under 5 seconds of decision time
per question, on both desktop and mobile.

## Question types (MVP)

1. **Borough ID** — pin on map, "which borough?" multiple choice.
2. **Neighborhood ID** — pin on map, "which neighborhood?" multiple choice
   with geographically-plausible distractors.
3. **Find the neighborhood** — "where is Sunnyside?", user taps the map,
   scored by distance to the target neighborhood's safe interior.
4. **Neighbor** — "which neighborhood borders Astoria?", multiple choice;
   reuses the adjacency data computed by the geo-data pipeline.

Outline-highlight and relative-geography question types are designed for
in the schema (`packages/domain`) but not required to ship in the first
vertical slice — see roadmap.

## Game modes (MVP)

- **Learn** — guided flashcard-style introduction (see a neighborhood
  highlighted + named, advance at your own pace).
- **Practice** — endless adaptive questions, weighted toward weak/new
  material with spaced repetition of previously-missed items.
- **Challenge** — fixed-length (10 question) scored session.

## Success signal

A returning player's accuracy on previously-weak neighborhoods measurably
improves over sessions, and question latency (time to answer) stays low —
this is a proxy for "the map is becoming intuitive," which is the entire
point (see the guiding principle in the project brief).
