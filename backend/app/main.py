"""RoadWatch backend CLI.

    python -m app.main initdb                  # create the SQLite schema
    python -m app.main process <event_folder>  # process one event folder
    python -m app.main explain <event_folder>  # show every pipeline stage (read-only)
    python -m app.main ingest                   # process all pending events once
    python -m app.main watch                    # watch pothole_events/ continuously
    python -m app.main synth --count 40         # generate + ingest demo events
    python -m app.main serve                    # run the API (uvicorn)
    python -m app.main stats                    # print DB counts
"""
from __future__ import annotations

import argparse
from pathlib import Path


def main() -> None:
    ap = argparse.ArgumentParser(prog="roadwatch-backend")
    sub = ap.add_subparsers(dest="cmd", required=True)

    sub.add_parser("initdb")
    p_proc = sub.add_parser("process")
    p_proc.add_argument("folder")
    p_explain = sub.add_parser("explain")
    p_explain.add_argument("folder")
    p_ing = sub.add_parser("ingest")
    p_ing.add_argument("--no-move", action="store_true", help="do not move processed folders")
    p_watch = sub.add_parser("watch")
    p_watch.add_argument("--interval", type=float, default=3.0)
    p_watch.add_argument("--no-move", action="store_true")
    p_synth = sub.add_parser("synth")
    p_synth.add_argument("--count", type=int, default=40)
    p_synth.add_argument("--ingest", action="store_true", default=True)
    p_serve = sub.add_parser("serve")
    p_serve.add_argument("--host", default="127.0.0.1")
    p_serve.add_argument("--port", type=int, default=8000)
    p_serve.add_argument("--reload", action="store_true")
    sub.add_parser("stats")

    args = ap.parse_args()

    if args.cmd == "initdb":
        from app.db import init_db
        init_db()
        print("Database initialised.")

    elif args.cmd == "process":
        from app.db import init_db
        from app.pipeline.process import process_event
        init_db()
        out = process_event(Path(args.folder))
        print(out)

    elif args.cmd == "explain":
        from app.explain import explain_event
        explain_event(Path(args.folder))

    elif args.cmd == "ingest":
        from app.watcher import process_once
        process_once(move=not args.no_move)

    elif args.cmd == "watch":
        from app.watcher import watch
        watch(interval=args.interval, move=not args.no_move)

    elif args.cmd == "synth":
        import shutil
        from app import config
        from app.db import init_db, connect
        from app.synth import generate
        from app.pipeline.process import process_event
        init_db()
        created = generate(count=args.count)
        conn = connect()
        try:
            confirmed = 0
            for folder in created:
                out = process_event(folder, conn=conn)
                if out.confirmed:
                    confirmed += 1
                # Move synth folders to processed so pothole_events/ stays clean
                # (the real sample is left in place as the canonical example).
                dest = config.EVENTS_PROCESSED_DIR / folder.name
                try:
                    if dest.exists():
                        shutil.rmtree(dest)
                    shutil.move(str(folder), str(dest))
                except Exception:
                    pass
            print(f"Processed {len(created)} synthetic events; {confirmed} confirmed.")
        finally:
            conn.close()

    elif args.cmd == "serve":
        import uvicorn
        uvicorn.run("app.api:app", host=args.host, port=args.port, reload=args.reload)

    elif args.cmd == "stats":
        from app.db import connect, init_db
        init_db()
        conn = connect()
        for t in ("potholes", "complaints", "observations", "rejected_events"):
            n = conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
            print(f"{t:16s} {n}")
        conn.close()


if __name__ == "__main__":
    main()
