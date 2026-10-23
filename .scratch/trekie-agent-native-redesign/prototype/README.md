# Trekie agent-native flow prototype

Throwaway prototype for validating the human information architecture before the V2 UI is implemented in the production app.

## Run

From the repository root:

```bash
python3 -m http.server 4173 --directory .scratch/trekie-agent-native-redesign/prototype
```

Open [http://localhost:4173](http://localhost:4173).

## Walkthrough

1. Open **Onboarding**. Pick **Connect an Agent** or **Start from existing work**.
2. Choose an Agent/source, accept the bounded scope, and review the generated Goal, Project, and Todo structure.
3. Use **Change the structure** to correct the draft with a direct choice, then choose **Looks right** and **Open Today**. No typing is needed.
4. On **Today**, open the current Todo or use **Open work**.
5. In **Change the direction**, enter one short line such as `Move the Project target to Sep 25`. Review the compact Agent mapping, then apply it or keep it unresolved. Use the toast's **Undo** action after applying.
6. On **Project**, select Todo rows, switch tabs, and click property chips to test direct editing. Open the current Todo to cycle **Priority**, mark it **Blocked**, then use **Resume work**.
7. Open **Needs you**. Select the Project approval, then try Approve, Change, Reject, and Undo.
8. Use **States** to inspect primitive empty, error, loading, disabled, focus, and selected states.
9. Try `1`, `2`, `3`, `Ctrl/Cmd + K`, and `Escape` without reaching for the mouse.

The state is intentionally in memory. Refresh or use **Reset prototype** to return to the starting scenario.
