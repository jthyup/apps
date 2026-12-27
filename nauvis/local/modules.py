"""Procedural single-product lines for normal-quality, unmodified Nauvis machines."""
from __future__ import annotations
from math import ceil, floor, isfinite

_SPEED = {"assembling-machine-2": .75, "assembling-machine-3": 1.25,
          "electric-furnace": 2.0}
_EAST, _SOUTH, _WEST, _NORTH = 4, 8, 12, 0
_MAX_MACHINES = 240


def _quantity(n):
    if isinstance(n, bool) or not isfinite(float(n)) or float(n) <= 0:
        raise ValueError("수량과 시간은 0보다 큰 수로 정해 줘.")
    return float(n)


def _pack(near, far, stack):
    """Allocate the three arm slots on one side, favouring the faster short arm."""
    # Treat each available speed estimate as an upper planning bound. Picking
    # from a moving belt also takes time. Discount multi-item hand capacity.
    fast, long = 1.95 * stack, 1.00 * stack
    if not far:
        return (min(3, max(1, ceil(near / fast - 1e-10))), 0, 3 * fast / near)
    options = []
    for i, j in ((1, 1), (2, 1), (1, 2)):
        ratio = min(i * fast / near, j * long / far)
        options.append((min(1., ratio), -(i+j), ratio, i, j))
    _, _, ratio, i, j = max(options)
    return i, j, ratio


def gen(recipe, target, machine):
    """Generate a tile-aligned world blueprint before translation.

    Ports point to occupied endpoint tiles. Inputs and outputs travel east.
    Rates and costs refer to the installed line at the estimated throughput,
    assuming supplied ingredients and a free output. Each repeated row has
    its own material ports and the rows share one wired power grid.
    """
    if machine not in _SPEED:
        raise ValueError("조립 기계 2·3 또는 전기 용광로를 골라 줘.")
    smelt = machine == "electric-furnace"
    name = recipe["name"]
    if not isinstance(name, str) or not name:
        raise ValueError("생산할 아이템을 골라 줘.")
    if smelt != (recipe.get("category", "smelting" if smelt else "crafting") == "smelting"):
        raise ValueError("제련법에는 전기 용광로, 조립법에는 조립 기계를 사용해 줘.")
    if not 1 <= len(recipe["inputs"]) <= (1 if smelt else 3):
        raise ValueError("재료가 1~3개인 조립법과 재료가 한 개인 제련법만 지원해.")
    target = _quantity(target)
    qty = _quantity(recipe["amount"])
    inputs = {item: _quantity(v) for item, v in recipe["inputs"].items()}
    order = sorted(inputs, key=lambda k: (-inputs[k], k))
    crafts_per_sec = _SPEED[machine] / _quantity(recipe["time"])
    # A bonus of one already gives fast inserters a two-item hand. The recipe
    # may supply the actual hand size, otherwise assume no capacity research.
    stack = 1 + .8 * (min(3, _quantity(recipe.get("hand", 1))) - 1)
    upper_near = order[0]
    upper_far = order[2] if len(order) == 3 else None
    lower_far = order[1] if len(order) >= 2 else None
    def pick(item):
        return inputs.get(item, 0) * crafts_per_sec
    top = _pack(pick(upper_near), pick(upper_far), stack)
    bottom = _pack(qty * crafts_per_sec, pick(lower_far), stack)
    nominal = crafts_per_sec * qty * 60
    unit = nominal * min(1., top[2], bottom[2])
    # Reserve a single red belt lane per item type, even on dual-lane feeds.
    # A fully compressed single lane supplies 15/s. Every output arm drops
    # to the same side of its belt, so never plan for more than this.
    largest_ratio = max(1., max(inputs.values()) / qty)
    unit = min(unit, 900 / largest_ratio)
    if unit <= 0 or target > unit * _MAX_MACHINES + 1e-6:
        raise ValueError("한 번에 기계 240대까지 배치할 수 있어. 분당 생산 목표를 줄여 줘.")
    count = max(1, ceil(target / unit - 1e-8))
    row_limit = max(1, min(24, floor(900 / (unit * largest_ratio) + 1e-8)))
    rows = (count + row_limit - 1) // row_limit
    widths = [count // rows + int(i < count % rows) for i in range(rows)]
    entities, wires, ports = [], [], []
    def add(kind, x, y, direction=0, **kwargs):
        n = len(entities) + 1
        e = dict(entity_number=n, name=kind, position={"x": x+.5, "y": y+.5}, **kwargs)
        if direction:
            e["direction"] = direction
        entities.append(e)
        return n
    def strip(start, end, y, kind, item, n):
        for x in range(start, end+1):
            add("fast-transport-belt", x, y, _EAST)
        ports.append({"x": start if kind == "in" else end, "y": y, "kind": kind,
                      "dir": _EAST, "items": [item],
                      "rate": round(unit * n * (inputs[item] / qty if kind == "in" else 1), 6)})
    def arms(x, y, north, pack):
        short, long, _ = pack
        ay = y - 2 if north else y + 2
        # A top arm picks north and drops inside the machine. A bottom
        # short arm picks north inside the machine and drops to the output.
        slots = {(1,0):([0],[]), (2,0):([-1,1],[]), (3,0):([-1,0,1],[]),
                 (1,1):([-1],[1]), (2,1):([-1,1],[0]), (1,2):([0],[-1,1])}
        shorts, longs = slots[(short,long)]
        for dx in shorts:
            add("fast-inserter", x+dx, ay, _NORTH)
        for dx in longs:
            add("long-handed-inserter", x+dx, ay, _NORTH if north else _SOUTH)
    top_space = 4 if upper_far else 3
    pitch = top_space + (4 if lower_far else 3) + 1
    previous = None
    for r, width in enumerate(widths):
        y = top_space + r * pitch
        end = 4 * width
        if upper_far:
            strip(0, end-1, y-4, "in", upper_far, width)
        strip(0, end-1, y-3, "in", upper_near, width)
        if lower_far:
            strip(0, end-1, y+4, "in", lower_far, width)
        strip(1, end, y+3, "out", name, width)
        left = None
        for i in range(width):
            x = 2 + i*4
            pole = add("medium-electric-pole", x-2, y)
            if left is not None:
                wires.append([left, 5, pole, 5])
            elif previous is not None:
                wires.append([previous, 5, pole, 5])
            else:
                ports.append({"x": 0, "y": y, "kind": "power", "dir": _WEST, "items": []})
            if i == 0:
                previous = pole
            left = pole
            # Furnaces automatically select the recipe from the incoming ore.
            add(machine, x, y, **({} if smelt else {"recipe": name}))
            arms(x, y, True, top)
            arms(x, y, False, bottom)
    rate = unit * count
    return {"entities": entities, "wires": wires, "ports": ports,
            "rate": round(rate, 6), "cost": {k: round(rate*v/qty, 6) for k,v in inputs.items()},
            "count": count, "rows": rows, "nominal": round(nominal*count, 6)}
