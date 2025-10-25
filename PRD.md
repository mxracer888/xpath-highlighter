
Product Requirements Document (PRD)
Product Name: XPath Highlighter (Working Title)
Author: chase
Version: 1.0
Date: 2025-10-25
1. Objective

Create a Chrome browser extension that automatically identifies and visually highlights DOM elements using XPath selectors when a webpage finishes rendering. The extension should be lightweight, configurable, and optimized for developers, automation engineers, testers, and scraping professionals who rely on XPath for element targeting.

2. Problem Statement

Existing tools help test XPath manually but do not persist and auto-run highlights on page load, creating friction for ongoing verification and debugging.

3. Goals & Success Criteria
Goal	Success Metric
Auto-highlight by configured XPath on page load	Correct element highlighted on first try
Configure XPath + color per domain or globally	Settings persist across sessions
Minimal performance impact	Page load increase < 50ms
Handle dynamic content (SPA)	Highlights appear after DOM mutations
4. Non-Goals

Full DevTools replacement

Cross-browser support (Chrome-only v1)

Shadow DOM (future)

5. User Persona

Developer / QA Engineer – Uses XPath for debugging and automation.

6. Key Features

Configure one or more XPath expressions with colors

URL scoping: glob/domain/regex

Optional MutationObserver to re-apply on dynamic changes

chrome.storage.sync persistence

7. User Stories
ID	Story	Priority
US1	Input XPath + color to highlight matching elements	P0
US2	Auto-run on page load without clicks	P0
US3	Persist settings across reloads	P0
US4	URL-specific rules	P1
US5	Observe DOM changes	P2
8. Flow

Install → 2) Set rules in Options → 3) Visit page → 4) Elements are highlighted

9. Technical Requirements

Manifest V3, content script at document_idle

Storage: chrome.storage.sync

Debounced MutationObserver

10. Roadmap

v1.0: MVP as above

v1.1: Import/Export rules, CSS selector support

v2.0: Shadow DOM, per-XPath animation, hot-reload messaging

11. Open Questions

Add a toolbar popup to toggle rules on/off per tab?

Provide per-rule priority/ordering?
