import {
  describe, it, expect, beforeEach, afterEach,
} from 'vitest';
import { newInstance } from '@jsplumb/browser-ui';

import { DEFAULT_SOURCE_MAX_CONNECTIONS } from 'src/utils/editorNodeUtils';

/**
 * Which end of a wire may be pulled off.
 *
 * jsPlumb lets a connection be dragged off either endpoint, and dropping it on
 * empty canvas fires `connection:detach`, which the editor persists as a
 * deletion. Pulling from the SOURCE end is nearly always a misfire — the user
 * meant to drag a new wire out of that node — so the editor blocks that end and
 * keeps the target end detachable.
 *
 * The mechanism is a single property with two traps in it, which is why this is
 * tested against the real library rather than a mock:
 *
 *   1. `Connection.isDetachable(ep)` resolves to `ep.connectionsDetachable` for
 *      whichever END is being dragged — so it is genuinely per-end.
 *   2. But Connection's CONSTRUCTOR forces `detachable: false` on the whole
 *      wire if either endpoint already carries `connectionsDetachable: false`,
 *      and `isDetachable` short-circuits on that. Setting the flag in
 *      `addEndpoint` therefore makes the wire undetachable from BOTH ends —
 *      silently taking the target end with it.
 *
 * So the flag has to be applied after the connection exists. A future
 * "simplification" that moves it into the endpoint options would look tidier
 * and quietly break half the behaviour; these tests fail if that happens.
 */

const SOURCE_ID = 'node-source';
const TARGET_ID = 'node-target';

let container;
let instance;

function makeNode(id, left) {
  const el = document.createElement('div');
  el.id = id;
  el.style.cssText = `position:absolute;width:120px;height:40px;left:${left}px;top:40px`;
  container.appendChild(el);
  return el;
}

function connect() {
  return instance.connect({
    source: document.getElementById(SOURCE_ID),
    target: document.getElementById(TARGET_ID),
    anchors: ['Right', 'Left'],
  });
}

beforeEach(() => {
  container = document.createElement('div');
  container.style.cssText = 'position:relative;width:900px;height:400px';
  document.body.appendChild(container);

  instance = newInstance({
    container,
    endpoint: 'Dot',
    connector: 'Bezier',
    maxConnections: DEFAULT_SOURCE_MAX_CONNECTIONS,
  });

  makeNode(SOURCE_ID, 40);
  makeNode(TARGET_ID, 400);
});

afterEach(() => {
  instance?.destroy?.();
  container?.remove();
});

describe('connection detach rules', () => {
  it('leaves a wire detachable from both ends by default', () => {
    const conn = connect();

    expect(conn.isDetachable(conn.endpoints[0])).toBe(true);
    expect(conn.isDetachable(conn.endpoints[1])).toBe(true);
  });

  it('blocks the source end while keeping the target end detachable', () => {
    const conn = connect();

    // What useJsPlumbCanvas.detachFromTargetEndOnly() does.
    conn.endpoints[0].connectionsDetachable = false;

    expect(conn.isDetachable(conn.endpoints[0])).toBe(false);
    expect(conn.isDetachable(conn.endpoints[1])).toBe(true);
  });

  it('keeps the wire itself detachable, which is what the target end depends on', () => {
    const conn = connect();
    conn.endpoints[0].connectionsDetachable = false;

    // `isDetachable` short-circuits to false for BOTH ends when this is false.
    expect(conn.detachable).toBe(true);
  });

  it('documents why the flag cannot be set in addEndpoint', () => {
    // Trap #2: declaring it up front poisons the whole connection, so the
    // target end stops being detachable as well. This is the mistake the
    // post-construction assignment exists to avoid.
    const poisoned = instance.addEndpoint(document.getElementById(SOURCE_ID), {
      anchors: 'Right',
      source: true,
      maxConnections: DEFAULT_SOURCE_MAX_CONNECTIONS,
      connectionsDetachable: false,
    });
    const conn = instance.connect({
      source: poisoned,
      target: document.getElementById(TARGET_ID),
      anchors: ['Right', 'Left'],
    });

    expect(conn.detachable).toBe(false);
    expect(conn.isDetachable(conn.endpoints[1])).toBe(false);
  });

  it('exposes a connection dblclick event the editor can delete on', async () => {
    const { EVENT_CONNECTION_DBL_CLICK } = await import('@jsplumb/browser-ui');
    const conn = connect();
    const seen = [];

    instance.bind(EVENT_CONNECTION_DBL_CLICK, (payload) => seen.push(payload));
    conn.connector?.canvas?.dispatchEvent(
      new MouseEvent('dblclick', { bubbles: true, cancelable: true }),
    );

    // The payload is the Connection itself — no { connection } wrapper — which
    // is what the editor's handler passes straight to deleteConnection().
    expect(seen).toHaveLength(1);
    expect(seen[0]).toBe(conn);
  });

  it('fires the detach event when a connection is deleted programmatically', async () => {
    const { EVENT_CONNECTION_DETACHED } = await import('@jsplumb/browser-ui');
    const conn = connect();
    const detached = [];

    instance.bind(EVENT_CONNECTION_DETACHED, (p) => detached.push(p));
    instance.deleteConnection(conn);

    // Double-click deletion relies on this: the existing detach handler is what
    // persists the removal, so dblclick deliberately does no API work itself.
    // Only that the event fires is asserted — under jsdom jsPlumb falls back to
    // generated element ids, so the payload's sourceId/targetId here say
    // nothing about what a browser reports.
    expect(detached).toHaveLength(1);
    expect(detached[0].connection).toBe(conn);
  });
});
