# BeetRoot 🫜

BeetRoot is a balcony garden planning app. It lets you create projects, define a balcony footprint, place beds and openings, add plants from a seeded catalog, and save plans through a FastAPI backend backed by PostgreSQL.

The repository contains:

- A React 19 + Vite frontend in `src/`
- A FastAPI backend in `backend/`
- A PostgreSQL service definition in `compose.yaml`


> [!WARNING]  
> This project is completely vibe-coded using GPT 5.4. I did not write a single line of code. 
> See below for some further info and (unstructured) thoughts.


## Features

- Create, rename, duplicate, and delete balcony garden projects
- Define balcony dimensions and complete setup before moving into planning
- Place, move, and resize beds on an interactive planner canvas
- Add openings and clearance zones to model access constraints
- Choose plants from a seeded catalog with spacing and companion metadata
- Place plants inside beds or leave them unplaced while iterating
- Autosave project changes to the backend API
- Import and export project data
- Export project plans to PDF
- Use undo and redo while editing layouts

## Screenshots

### Project Overview

![Landing page](assets/landing.png)

### Balcony Setup

![Balcony Setup](assets/balcony.png)

### Planning Canvas
You can add new planting beds by drawing directly on the canvas.
You can add balcony boxes to sides without opening by clicking the plus button on the respective edge.

Choose a plant from the dropdown menu and it will appear on the canvas. You can drag and drop it to place it in the correct bed or box.
The halo indicates the suggested planting distance to another plant. This is simply a visual guidance and not an enforced restriction. 

![Planting](assets/planting.png)

A hint next to the name of the bed indicates whether plants within this bed complement or restrict each others growth.

![Neighbor info](assets/neighbors.png)

### Plant Summary

You can get a planting summary by bed/box and a total shopping list using the respective button.


![Plant summary](assets/summary.png)


### Exporting your project

You can export your project as JSON or as PDF.


## Prerequisites

- `bun` for the frontend
- `pixi` for the backend task runner and Python environment
- Docker Desktop or another Docker runtime for PostgreSQL

If you do not want to use `pixi`, the backend can also be run with a regular Python 3.12 environment and `pip install -r backend/requirements.txt`.

## Quick Start

1. Install frontend dependencies:

```bash
bun install
```

2. Start PostgreSQL:

```bash
docker compose up -d
```

3. Create a backend environment file:

```bash
cp backend/.env.example backend/.env
```

4. Start the backend from the repository root:

```bash
bun run backend:dev
```

The API starts on `http://localhost:8000`. On startup it creates the database schema and seeds the plant catalog.

5. In a second terminal, start the frontend:

```bash
bun run dev
```

The Vite app runs on `http://localhost:5173`.

## Environment

The frontend uses `VITE_API_URL` and defaults to `http://localhost:8000` if it is not set.

The backend reads environment variables from `backend/.env` with the `BEETROOT_` prefix. The example file includes:

```env
BEETROOT_DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/beetroot
BEETROOT_ALLOWED_ORIGINS=["http://localhost:5173"]
```


Run that command from the repository root so the backend can load `backend/.env`.

## Useful Commands

```bash
bun run dev          # start frontend
bun run backend:dev  # start backend via pixi
bun run test         # run frontend/unit tests
bun run build        # production build
bun run lint         # lint the frontend code
```

## Project Structure

- `src/`: React frontend, planner UI, client-side state, tests
- `backend/app/`: FastAPI app, models, schemas, seed data
- `compose.yaml`: local PostgreSQL service
- `pixi.toml`: backend Python dependencies and tasks

## Vibe Coding Experience 🤖
I wanted to quickly create a cool tool so that I don't have to do the garden planning on paper like a caveman 🪨
Planning a balcony garden can get surprisingly complex. Especially when considering stuff like for instance good or bad pairings or the structural integrity of your balcony (not included in the planner yet).

Also, I wanted to see how far I can get with just vibe coding and not touching code manually. In fact, this section of the README is the only part I have actually written myself.
That being said, I did skim through the code from time to time and tried to guide Codex to do "the correct thing", e.g. by forcing it to use `shadcn` and `tailwind` instead of defining and styling stuff like buttons itself.

The larger the project grew the more tedious it became to fix stuff. Codex kept unfixing bugs (no matter if keeping or clearing the context), but that might be a user error 🤷‍♀️
The UX is kinda 'meh' in some places, e.g. items jump around when grabbing them at the wrong place and they sometimes snap to some weird positions.

I spent a couple of hours vibing this tool and, yes, this would have been a lot faster to do on paper I guess, but it was a fun ride 🎢. 
And to be honest, without having coding agents being so good I would have never even thought of spending the time doing this as it would have cost me at least a week to do it all myself.
