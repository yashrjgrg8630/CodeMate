# Legacy frontend integration snapshot

This directory is a historical patch snapshot, not the active frontend source. Do not copy
these files into the application: they are not kept in sync with the current frontend and
include an older `/_app` guard whose server-rendering path skips session verification.

The canonical frontend is the sibling `../CodeMate-Frontend` project. Its shared route
guard waits for backend session confirmation before rendering workspace content. See the
repository root README for the current authentication architecture and route behavior.
