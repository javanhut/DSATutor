"""Turns `oxigen --trace` output into DSATutor steps.

Reads the trace from stdin; argv[1] is the learner's code, which occupies the
first lines of the traced file. Values are rebuilt as Python objects so
tracer.py serializes them and detects structures exactly as it does for
Python runs. Prints {"steps": [...], "truncated": bool} as JSON.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I leaves it off
from tracer import DSATracer, MAX_STEPS, json_safe  # noqa: E402

EVENT_RE = re.compile(r'\[trace\] *line (\d+) +(.+?) #\d+(?:  (.*))?$')
STR_RE = re.compile(r'"((?:[^"\\]|\\.)*)"')
NUM_RE = re.compile(r'-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?')
WORD_RE = re.compile(r'[A-Za-z_]\w*')
OPAQUE_RE = re.compile(r'<[^<>]*>')
ESCAPES = {'n': '\n', 't': '\t', 'r': '\r', '0': '\0'}


class Struct:
    """An Oxigen struct value. tracer.py recognizes nodes by attribute names."""

    def __init__(self, text):
        self._text = text

    def __repr__(self):
        return self._text


class Values:
    """Parses `name = value, name = value` as Oxigen's trace prints it."""

    def __init__(self, text):
        self.s, self.i, self.path = text, 0, []

    def eat(self, token):
        while self.s.startswith(' ', self.i):
            self.i += 1
        if self.s.startswith(token, self.i):
            self.i += len(token)
            return True
        return False

    def match(self, regex):
        self.eat('')
        m = regex.match(self.s, self.i)
        if m:
            self.i = m.end()
        return m

    def locals(self):
        out = {}
        while self.i < len(self.s):
            name = self.match(WORD_RE)
            if not name or not self.eat('='):
                raise ValueError('expected name = value')
            out[name.group()] = self.value()
            self.eat(',')
        return out

    def items(self, close):
        items = []
        while not self.eat(close):
            items.append(self.value())
            self.eat(',')
        return items

    def value(self):
        start = self.i
        if self.eat('['):
            return self.items(']')
        if self.eat('('):
            return tuple(self.items(')'))
        if self.eat('{'):
            out = {}
            while not self.eat('}'):
                key = self.value()
                if not self.eat(':'):
                    raise ValueError('expected :')
                out[key if isinstance(key, (str, int, float, bool, tuple)) or key is None else repr(key)] = self.value()
                self.eat(',')
            return out
        m = self.match(STR_RE)
        if m:
            return re.sub(r'\\(.)', lambda e: ESCAPES.get(e.group(1), e.group(1)), m.group(1))
        m = self.match(NUM_RE)
        if m:
            text = m.group()
            return float(text) if any(c in text for c in '.eE') else int(text)
        m = self.match(OPAQUE_RE)
        if m:
            if m.group() == '<cycle>' and self.path:
                # The trace doesn't say which enclosing node a cycle returns to.
                # ponytail: assumes the parent, the usual back edge; exact for
                # hasCycle, approximate for graph edges.
                return self.path[-2] if len(self.path) > 1 else self.path[-1]
            return m.group()
        m = self.match(WORD_RE)
        if not m:
            raise ValueError('unexpected text at %d' % self.i)
        word = m.group()
        if word in ('None', 'True', 'False'):
            return {'None': None, 'True': True, 'False': False}[word]
        if not self.eat('{'):
            return word
        obj = Struct('')
        self.path.append(obj)
        while not self.eat('}'):
            field = self.match(WORD_RE)
            if not field or not self.eat(':'):
                raise ValueError('expected field: value')
            setattr(obj, field.group(), self.value())
            self.eat(',')
        self.path.pop()
        obj._text = self.s[start:self.i].strip()[:100]
        return obj


def dedupe_graphs(structures):
    """Oxigen prints a node once per path to it, so graphs repeat nodes."""
    for s in structures:
        if s.get('type') == 'graph':
            data = s['data']
            data['nodes'] = list(dict.fromkeys(data['nodes']))
            seen = {(e['from'], e['to']): e for e in data['edges']}
            data['edges'] = list(seen.values())
    return structures


def main():
    with open(sys.argv[1]) as f:
        code = f.read()
    last_line = len(code.split('\n'))
    tracer = DSATracer(code)
    steps, truncated, in_learner_code = [], False, False

    for raw in sys.stdin:
        raw = raw.rstrip('\n')
        if raw.startswith('[trace] stopped after'):
            # oxigen's own event limit; hit in the judge's checks after the
            # learner's code returned, it cuts nothing the learner wrote.
            truncated = in_learner_code
            break
        m = EVENT_RE.match(raw)
        if not m:
            continue  # the program's own error output
        line, func = int(m.group(1)), m.group(2)
        in_learner_code = line <= last_line
        if line > last_line:
            continue  # the judge's harness, after the learner's code
        if func != '<script>' and line == 1:
            continue  # oxigen reports `give x when cond` checks as line 1
        if len(steps) == MAX_STEPS:
            truncated = True
            break
        try:
            values = Values(m.group(3) or '').locals()
        except (ValueError, RecursionError):
            values = {}
        values = {k: v for k, v in values.items()
                  if not k.startswith('_') and k not in ('self', 'cls')
                  and k not in DSATracer.EXCLUDED_SYMBOLS}
        text = tracer.code_lines[line - 1].strip()
        steps.append({
            'lineNum': line,
            'function': 'main' if func == '<script>' else func,
            'state': f'Line {line}: {text[:50]}...' if len(text) > 50 else f'Line {line}: {text}',
            'locals': tracer.serialize_variables(values),
            'structures': dedupe_graphs(tracer.detect_structures(values)),
        })

    print(json.dumps(json_safe({'steps': steps, 'truncated': truncated}), default=repr))


if __name__ == '__main__':
    main()
