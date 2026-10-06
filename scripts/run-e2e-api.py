import asyncio
import sys
from pathlib import Path

import uvicorn

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
config = uvicorn.Config("api.index:app", host="127.0.0.1", port=8216)
server = uvicorn.Server(config)
asyncio.Runner(loop_factory=asyncio.SelectorEventLoop).run(server.serve())
