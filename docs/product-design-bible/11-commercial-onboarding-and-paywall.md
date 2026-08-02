# Commercial onboarding and paywall

[← Product Design Bible index](../PRODUCT-DESIGN-BIBLE.md)

### 10. Commercial onboarding and paywall

#### 10.1 Commercial offer

- One complete individual plan.
- 14-day full-feature trial.
- $18 per month.
- $180 per year.
- Annual is presented as the recommended value, not preselected without consent.
- Fair-use AI is included.
- No advertisements.
- No crippled free plan initially.
- No separate charge for basic AI.
- Student pricing is Explicitly deferred.

Prices are Decided for the initial validation offer and must be configurable without redesign.

#### 10.2 Activation objective

Onboarding must create a real Project, accepted Today plan, and first Focus session in approximately ten minutes. It must not ask the user to model every Goal, Area, or historical commitment.

#### 10.3 Exact onboarding flow

| Step | Prompt/content | Required input | Primary action |
|---:|---|---|---|
| 1 | **Do your most important work.** Short promise and privacy statement | None | Begin |
| 2 | **What are you currently trying to complete?** | Natural-language result | Continue |
| 3 | **What does done mean?** | Definition of done | Continue |
| 4 | Important commitments | At least one of deadline, fixed event, or “none” | Continue |
| 5 | **Which result matters most during the next several weeks?** | Primary direction | Continue |
| 6 | Working reality | Best work period, common blocker, current capacity | Build first plan |
| 7 | Optional import | Calendar/Tasks/Notes connection or explicit skip | Connect / Skip |
| 8 | First plan proposal | Review Main outcome, current task, Focus duration, essential commitment, shutdown | Accept plan |
| 9 | Focus preparation | Confirm intended output and first action | Begin first Focus |

Rules:

- Account creation occurs before persistent data is needed, using the minimum available authentication path.
- Payment details are not required to start the trial.
- Optional import never blocks first value.
- The first Project uses the user’s own language; AI may tighten wording as an editable draft.
- Onboarding progress is resumable.
- Skipping a non-required question uses a neutral default and remains editable later.
- Onboarding ends in Focus, not a dashboard or tutorial completion screen.

#### 10.4 Trial communication

| Moment | Surface | Message responsibility |
|---|---|---|
| Start | Welcome and account | State 14 full-feature days and no card requirement if commercially supported |
| Day 7 | Account/trial status, not Focus | Show continuity created so far and remaining days |
| Day 12 | Today after session close or Review | Explain upcoming trial end and plan choices |
| Day 14 | Today entry | Allow access to export and subscription choice; preserve data |
| Expired | Paywall | Explain value, price, retained data, and what remains accessible |

Trial reminders never appear during Active Focus or blocker handling.

#### 10.5 Paywall layout and behavior

**Visual order**

1. Headline: **Keep your work continuity.**
2. User-specific value evidence when available: Projects with valid next actions, sessions closed with continuity, resumptions, and Artifacts. No inflated counterfactual claims.
3. Product promise in three lines: Know what matters, Start the work, Never lose the thread.
4. Annual and monthly options.
5. Included features and fair-use AI statement.
6. Renewal and cancellation terms.
7. **Continue with annual** or the selected plan as the single primary action.
8. Restore purchase, export data, and account controls.

**Behavior**

- No countdown manipulation, obscured close control, pre-checked add-on, hidden renewal, or false scarcity.
- Failed payment preserves product data and allows retry.
- Past-due subscribers receive a grace state before read/write restriction.
- After expiration, the user retains read-only access, complete export, subscription management, and account deletion for at least the product-defined retention period.
- Successful checkout returns to the exact interrupted destination.

#### 10.6 Retention loop

Retention is earned through:

- trustworthy Today proposals;
- faster starts;
- reliable session close;
- cheap Project resumption;
- useful Reviews;
- visible completed Artifacts.

Trekie does not use arbitrary streaks, notification pressure, feature withholding during the trial, or data hostage mechanics.

