# Adaptive planning

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

### 11. Adaptive planning rules

#### 11.1 Inputs

Planning may use:

- accepted Goals and Project priority;
- valid current next actions;
- external deadlines, internal commitments, preferred dates, and Review dates as distinct types;
- fixed events and travel;
- available work windows;
- Task duration range;
- work type and energy requirement;
- declared capacity;
- dependencies;
- protected work;
- recent actual durations;
- user planning preferences;
- essential life support constraints;
- previous accepted/rejected proposals.

Planning may not infer clinical state, moral worth, or objective importance from app activity.

#### 11.2 Capacity

| Capacity | Default planning envelope | High-energy sessions | Buffer |
|---|---|---:|---:|
| High | Up to 70% of available time | Up to 3 | At least 20% |
| Normal | Up to 65% | Up to 2 | At least 25% |
| Reduced | Up to 50% | Up to 1 | At least 35% |
| Recovery | Four-category Recovery plan | 0–1 short | Majority unallocated |

These are proposal defaults, not limits the user cannot override.

#### 11.3 Main outcome selection

The Main outcome is selected by:

1. hard external risk;
2. Project blocking value;
3. strategic importance to the current Goal;
4. continuity value of finishing or preserving momentum;
5. fit with capacity and available windows;
6. cost of displacement.

Trekie explains which factors dominated. It does not use an opaque numeric productivity score in the interface.

#### 11.4 Fixed versus flexible work

- Fixed events are externally constrained and never moved by ordinary replanning.
- Flexible work blocks may move after proposal approval.
- Routines recur but may be reduced, skipped, or expired.
- Buffers reserve uncertainty and are not silently consumed.
- Optional blocks are the first to drop.
- Real deadlines never derive from preferred dates.

#### 11.5 Manual overrides

Users may:

- protect an outcome, Task, or work block;
- replace the Main outcome;
- change duration;
- move flexible work;
- exclude a Task from planning;
- reduce scope;
- make the plan lighter or more ambitious;
- reject a learned estimate;
- override active-Project guidance.

Overrides remain visible in the current Plan and may be remembered only through an explicit preference action.

#### 11.6 Replanning trigger and order

Replanning begins only by user action or an actionable proposal when:

- work took longer;
- work could not begin;
- interruption occurred;
- capacity changed;
- a new obligation arrived;
- priority changed;
- a dependency resolved or appeared;
- the remaining schedule no longer fits.

Replanning order:

1. preserve fixed events;
2. preserve completed work;
3. recalculate available time;
4. protect the highest-value remaining result;
5. reduce scope before fragmenting important work;
6. move optional and lower-value flexible work;
7. preserve buffer and shutdown;
8. state every consequential change;
9. wait for approval.

#### 11.7 Explainability

Every plan proposal displays:

- why the Main outcome is first;
- why the current Task fits now;
- what did not fit;
- what risk remains;
- which assumptions came from user declarations versus historical patterns.

The explanation uses at most three high-value reasons by default, with evidence available on demand.

