# Project Architecture: Landing Page & Moodle (AVA)

## Overview
This project consists of a landing page and a Moodle LMS installation.

### Structure
- `/var/www/html/index.html`: Main landing page.
- `/var/www/html/ava/`: Moodle LMS installation.

## Moodle Details
- **Version:** 4.3.12 (Build: 20250414)
- **Branch:** 403
- **Installation Path:** `/var/www/html/ava`
- **Data Root:** Defined in `config.php` (not tracked in Git).

### Customizations
- **Themes:** Includes `boost`, `classic`, and `moove`.
- **Plugins:** Standard Moodle 4.3 plugins.

## Development Rules
- **Environment:** Linux (Ubuntu/Oracle)
- **Permissions:** Moodle files are managed without `sudo` where possible.
- **Git Strategy:**
  - `main` branch for stable deployment.
  - All sensitive files (passwords, keys, config) are ignored via `.gitignore`.
  - Use `config-example.php` as a template for new environments.
- **Commit Guidelines:**
  - Organized commits with clear messages.
  - Follow attribution guidelines for AI-generated changes.

## Maintenance
- **Caches:** Moodle caches are located in `moodledata` and internal `cache` folders (ignored).
- **Backups:** SQL and ZIP backups are ignored to avoid repo bloat.
