/** Minimal W3C-compatible DOM shim enabling mounted React 19 + React Router 7 tests in Node. */

function createStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(String(key), String(value));
    },
    removeItem(key) {
      map.delete(String(key));
    },
    key(index) {
      return Array.from(map.keys())[index] ?? null;
    },
  };
}

function invokeListeners(listenersMap, target, event, capturePhase) {
  const bucket = listenersMap.get(event.type);
  if (!bucket || bucket.length === 0) return;
  for (const entry of [...bucket]) {
    if (entry.capture !== capturePhase) continue;
    Object.defineProperty(event, 'currentTarget', {
      value: target,
      configurable: true,
      enumerable: true,
    });
    if (entry.once) {
      target.removeEventListener(event.type, entry.listener, capturePhase);
    }
    if (typeof entry.listener === 'function') {
      entry.listener.call(target, event);
    } else if (entry.listener && typeof entry.listener.handleEvent === 'function') {
      entry.listener.handleEvent(event);
    }
    if (event._immediateStopped) break;
  }
}

class ShimEventTarget {
  constructor() {
    this._listeners = new Map();
  }

  addEventListener(type, listener, options) {
    if (!listener) return;
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const once = typeof options === 'object' && Boolean(options?.once);
    const bucket = this._listeners.get(type) ?? [];
    if (!bucket.some((e) => e.listener === listener && e.capture === capture)) {
      bucket.push({ listener, capture, once });
      this._listeners.set(type, bucket);
    }
  }

  removeEventListener(type, listener, options) {
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const bucket = this._listeners.get(type);
    if (!bucket) return;
    this._listeners.set(
      type,
      bucket.filter((e) => !(e.listener === listener && e.capture === capture)),
    );
  }

  dispatchEvent(event) {
    Object.defineProperty(event, 'target', {
      value: this,
      configurable: true,
      enumerable: true,
    });

    const origStop = event.stopPropagation?.bind(event);
    const origStopImm = event.stopImmediatePropagation?.bind(event);
    event._stopped = false;
    event._immediateStopped = false;
    event.stopPropagation = () => {
      event._stopped = true;
      origStop?.();
    };
    event.stopImmediatePropagation = () => {
      event._stopped = true;
      event._immediateStopped = true;
      origStopImm?.();
    };

    const ancestors = [];
    let cur = this;
    while (cur) {
      ancestors.push(cur);
      if (cur.parentNode) {
        cur = cur.parentNode;
      } else if (cur.nodeType === 9 && cur.defaultView) {
        cur = cur.defaultView;
      } else {
        cur = null;
      }
    }

    // Capture phase (window -> document -> ... -> parent)
    for (let i = ancestors.length - 1; i >= 1; i -= 1) {
      if (event._stopped) break;
      invokeListeners(ancestors[i]._listeners, ancestors[i], event, true);
    }

    // Target + Bubble phase
    for (let i = 0; i < ancestors.length; i += 1) {
      if (event._stopped) break;
      if (i > 0 && !event.bubbles) break;
      invokeListeners(ancestors[i]._listeners, ancestors[i], event, false);
    }

    return !event.defaultPrevented;
  }
}

class ShimNode extends ShimEventTarget {
  constructor(nodeType, nodeName, ownerDocument = null) {
    super();
    this.nodeType = nodeType;
    this.nodeName = nodeName;
    this.ownerDocument = ownerDocument;
    this.parentNode = null;
    this.childNodes = [];
  }

  get firstChild() {
    return this.childNodes[0] ?? null;
  }

  get lastChild() {
    return this.childNodes[this.childNodes.length - 1] ?? null;
  }

  get nextSibling() {
    if (!this.parentNode) return null;
    const idx = this.parentNode.childNodes.indexOf(this);
    return idx >= 0 ? (this.parentNode.childNodes[idx + 1] ?? null) : null;
  }

  get previousSibling() {
    if (!this.parentNode) return null;
    const idx = this.parentNode.childNodes.indexOf(this);
    return idx > 0 ? (this.parentNode.childNodes[idx - 1] ?? null) : null;
  }

  get parentElement() {
    return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null;
  }

  get isConnected() {
    let cur = this;
    while (cur) {
      if (cur === this.ownerDocument || cur === this.ownerDocument?.documentElement) {
        return true;
      }
      cur = cur.parentNode;
    }
    return false;
  }

  contains(other) {
    let cur = other;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parentNode;
    }
    return false;
  }

  appendChild(child) {
    return this.insertBefore(child, null);
  }

  insertBefore(node, before) {
    if (node.nodeType === 11) {
      const children = [...node.childNodes];
      for (const child of children) {
        this.insertBefore(child, before);
      }
      return node;
    }
    if (node.parentNode) {
      node.parentNode.removeChild(node);
    }
    node.parentNode = this;
    if (before) {
      const idx = this.childNodes.indexOf(before);
      if (idx !== -1) {
        this.childNodes.splice(idx, 0, node);
        return node;
      }
    }
    this.childNodes.push(node);
    return node;
  }

  removeChild(child) {
    const idx = this.childNodes.indexOf(child);
    if (idx !== -1) {
      this.childNodes.splice(idx, 1);
      child.parentNode = null;
    }
    return child;
  }

  remove() {
    if (this.parentNode) {
      this.parentNode.removeChild(this);
    }
  }

  get textContent() {
    return this.childNodes.map((c) => c.textContent ?? '').join('');
  }

  set textContent(value) {
    for (const c of [...this.childNodes]) {
      this.removeChild(c);
    }
    if (value !== null && value !== undefined && String(value) !== '') {
      this.appendChild(this.ownerDocument.createTextNode(String(value)));
    }
  }
}

class ShimText extends ShimNode {
  constructor(data, ownerDocument) {
    super(3, '#text', ownerDocument);
    this.nodeValue = String(data ?? '');
  }
  get data() {
    return this.nodeValue;
  }
  set data(v) {
    this.nodeValue = String(v ?? '');
  }
  get textContent() {
    return this.nodeValue;
  }
  set textContent(v) {
    this.nodeValue = String(v ?? '');
  }
}

class ShimComment extends ShimNode {
  constructor(data, ownerDocument) {
    super(8, '#comment', ownerDocument);
    this.nodeValue = String(data ?? '');
  }
  get textContent() {
    return '';
  }
}

class ShimDocumentFragment extends ShimNode {
  constructor(ownerDocument) {
    super(11, '#document-fragment', ownerDocument);
  }
}

class ShimElement extends ShimNode {
  constructor(tagName, ownerDocument) {
    super(1, tagName.toUpperCase(), ownerDocument);
    this.tagName = this.nodeName;
    this.namespaceURI = 'http://www.w3.org/1999/xhtml';
    this.attrs = new Map();
    this.style = {};
    this._value = '';
    this._checked = false;
    this._disabled = false;
  }

  get id() {
    return this.attrs.get('id') ?? '';
  }
  set id(v) {
    this.setAttribute('id', v);
  }

  get className() {
    return this.attrs.get('class') ?? '';
  }
  set className(v) {
    this.setAttribute('class', v);
  }

  get disabled() {
    return this._disabled || this.attrs.has('disabled');
  }
  set disabled(v) {
    this._disabled = Boolean(v);
    if (this._disabled) this.attrs.set('disabled', '');
    else this.attrs.delete('disabled');
  }

  get value() {
    return this._value;
  }
  set value(v) {
    this._value = String(v ?? '');
  }

  get checked() {
    return this._checked;
  }
  set checked(v) {
    this._checked = Boolean(v);
  }

  setAttribute(name, value) {
    const key = String(name).toLowerCase();
    this.attrs.set(key, String(value ?? ''));
    if (key === 'disabled') this._disabled = true;
    if (key === 'value') this._value = String(value ?? '');
  }
  getAttribute(name) {
    return this.attrs.get(String(name).toLowerCase()) ?? null;
  }
  hasAttribute(name) {
    return this.attrs.has(String(name).toLowerCase());
  }
  removeAttribute(name) {
    const key = String(name).toLowerCase();
    this.attrs.delete(key);
    if (key === 'disabled') this._disabled = false;
  }
  setAttributeNS(_ns, name, value) {
    this.setAttribute(name, value);
  }

  set innerHTML(html) {
    for (const c of [...this.childNodes]) {
      this.removeChild(c);
    }
    if (html) {
      this.appendChild(this.ownerDocument.createTextNode(String(html)));
    }
  }
  get innerHTML() {
    return this.textContent;
  }

  focus() {
    if (this.ownerDocument) this.ownerDocument.activeElement = this;
  }
  blur() {
    if (this.ownerDocument && this.ownerDocument.activeElement === this) {
      this.ownerDocument.activeElement = this.ownerDocument.body;
    }
  }
  click() {
    const evt = new ShimMouseEvent('click', { bubbles: true, cancelable: true });
    this.dispatchEvent(evt);
  }

  querySelectorAll(selector) {
    const results = [];
    const visit = (node) => {
      for (const child of node.childNodes) {
        if (child.nodeType === 1) {
          if (matchesSimpleSelector(child, selector)) results.push(child);
          visit(child);
        }
      }
    };
    visit(this);
    return results;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

class ShimHTMLElement extends ShimElement {}
class ShimHTMLInputElement extends ShimHTMLElement {
  get type() {
    return (this.attrs.get('type') ?? 'text').toLowerCase();
  }
  set type(v) {
    this.setAttribute('type', v);
  }
  get defaultValue() {
    return this.attrs.get('value') ?? '';
  }
  set defaultValue(v) {
    this.setAttribute('value', v);
  }
  get value() {
    return this._value;
  }
  set value(v) {
    this._value = String(v ?? '');
  }
}
class ShimHTMLTextAreaElement extends ShimHTMLElement {
  get type() {
    return 'textarea';
  }
  get value() {
    return this._value;
  }
  set value(v) {
    this._value = String(v ?? '');
  }
}
class ShimHTMLSelectElement extends ShimHTMLElement {
  get value() {
    return this._value;
  }
  set value(v) {
    this._value = String(v ?? '');
  }
  get options() {
    return this.querySelectorAll('option');
  }
  get selectedIndex() {
    const opts = this.options;
    return opts.findIndex((opt) => opt.selected);
  }
}
class ShimHTMLOptionElement extends ShimHTMLElement {
  get value() {
    return this._value || this.textContent;
  }
  set value(v) {
    this._value = String(v ?? '');
  }
  get selected() {
    return Boolean(this._selected || this.attrs.has('selected'));
  }
  set selected(v) {
    this._selected = Boolean(v);
  }
  get text() {
    return this.textContent;
  }
}
class ShimHTMLIFrameElement extends ShimHTMLElement {}
class ShimHTMLFormElement extends ShimHTMLElement {}
class ShimHTMLButtonElement extends ShimHTMLElement {
  get type() {
    return (this.attrs.get('type') ?? 'submit').toLowerCase();
  }
  set type(v) {
    this.setAttribute('type', v);
  }
}

function matchesSimpleSelector(el, selector) {
  const s = selector.trim();
  if (s.startsWith('#')) return el.id === s.slice(1);
  if (s.startsWith('.')) {
    const cls = s.slice(1);
    return (el.className || '').split(/\s+/).includes(cls);
  }
  return el.tagName.toLowerCase() === s.toLowerCase();
}

class ShimDocument extends ShimNode {
  constructor() {
    super(9, '#document', null);
    this.ownerDocument = this;
    this.defaultView = null;
    this.title = '';
    this.documentElement = new ShimElement('html', this);
    this.head = new ShimElement('head', this);
    this.body = new ShimHTMLElement('body', this);
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
    this.appendChild(this.documentElement);
    this.activeElement = this.body;
    this.oninput = null;
    this.onchange = null;
    this.onsubmit = null;
  }

  createElement(tag) {
    const lower = String(tag).toLowerCase();
    if (lower === 'input') return new ShimHTMLInputElement(lower, this);
    if (lower === 'textarea') return new ShimHTMLTextAreaElement(lower, this);
    if (lower === 'select') return new ShimHTMLSelectElement(lower, this);
    if (lower === 'option') return new ShimHTMLOptionElement(lower, this);
    if (lower === 'iframe') return new ShimHTMLIFrameElement(lower, this);
    if (lower === 'form') return new ShimHTMLFormElement(lower, this);
    if (lower === 'button') return new ShimHTMLButtonElement(lower, this);
    return new ShimHTMLElement(lower, this);
  }
  createElementNS(_ns, tag) {
    return this.createElement(tag);
  }
  createTextNode(data) {
    return new ShimText(data, this);
  }
  createComment(data) {
    return new ShimComment(data, this);
  }
  createDocumentFragment() {
    return new ShimDocumentFragment(this);
  }
  getElementById(id) {
    return this.body.querySelector(`#${id}`);
  }
  querySelector(selector) {
    return this.body.querySelector(selector);
  }
  querySelectorAll(selector) {
    return this.body.querySelectorAll(selector);
  }
}

class ShimMouseEvent extends Event {
  constructor(type, init = {}) {
    super(type, { bubbles: init.bubbles ?? true, cancelable: init.cancelable ?? true });
    this.button = init.button ?? 0;
  }
}

export function installTestDomEnvironment() {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const doc = new ShimDocument();
  const storage = createStorage();

  const win = Object.assign(new ShimEventTarget(), {
    document: doc,
    localStorage: storage,
    navigator: { userAgent: 'node-test' },
    location: { href: 'http://localhost:5173/', pathname: '/', search: '', hash: '' },
    history: {
      replaceState() {},
      pushState() {},
    },
    requestAnimationFrame: (cb) => setTimeout(() => cb(Date.now()), 0),
    cancelAnimationFrame: (id) => clearTimeout(id),
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
    Event,
    MouseEvent: ShimMouseEvent,
    Node: ShimNode,
    Element: ShimElement,
    HTMLElement: ShimHTMLElement,
    HTMLInputElement: ShimHTMLInputElement,
    HTMLTextAreaElement: ShimHTMLTextAreaElement,
    HTMLSelectElement: ShimHTMLSelectElement,
    HTMLOptionElement: ShimHTMLOptionElement,
    HTMLIFrameElement: ShimHTMLIFrameElement,
    HTMLFormElement: ShimHTMLFormElement,
    HTMLButtonElement: ShimHTMLButtonElement,
  });
  doc.defaultView = win;

  globalThis.MouseEvent = ShimMouseEvent;
  globalThis.window = win;
  globalThis.document = doc;
  globalThis.Node = ShimNode;
  globalThis.Element = ShimElement;
  globalThis.HTMLElement = ShimHTMLElement;
  globalThis.HTMLInputElement = ShimHTMLInputElement;
  globalThis.HTMLTextAreaElement = ShimHTMLTextAreaElement;
  globalThis.HTMLSelectElement = ShimHTMLSelectElement;
  globalThis.HTMLOptionElement = ShimHTMLOptionElement;
  globalThis.HTMLIFrameElement = ShimHTMLIFrameElement;
  globalThis.HTMLFormElement = ShimHTMLFormElement;
  globalThis.HTMLButtonElement = ShimHTMLButtonElement;
  if (typeof globalThis.requestAnimationFrame === 'undefined') {
    globalThis.requestAnimationFrame = win.requestAnimationFrame;
  }

  return {
    window: win,
    document: doc,
    localStorage: storage,
  };
}

export function setNativeInputValue(input, value) {
  const proto =
    input instanceof globalThis.HTMLTextAreaElement
      ? globalThis.HTMLTextAreaElement.prototype
      : globalThis.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) {
    setter.call(input, value);
  } else {
    input.value = value;
  }
  const event = new Event('input', { bubbles: true, cancelable: true });
  input.dispatchEvent(event);
}

export function submitFormElement(form) {
  const event = new Event('submit', { bubbles: true, cancelable: true });
  form.dispatchEvent(event);
}

export function flushAsyncTicks(delayMs = 20) {
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}
