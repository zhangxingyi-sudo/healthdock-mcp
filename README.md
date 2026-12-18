# healthdock-mcp

Launcher for the local Apple Health MCP server that ships inside the [HealthDock](https://gethealthdock.com/en/apple-health-mcp/) Mac app. The server itself lives in the app (closed source); this repository contains only the launcher (MIT). Your data stays on your Mac: the server talks to your AI client over stdio as a local process and does not go through any server.

## What you can ask

Once it is connected, your AI client can answer questions from your own Apple Health history, for example:

- "How did I sleep this week compared with my last 28 days?"
- "Should I train hard today? Check my resting heart rate, HRV and last night's sleep."
- "Show my resting heart rate for the two weeks around the trip I logged."
- "Prepare a one-page summary for my doctor's appointment."
- "Log that I had two drinks last night." (stored as a life event, only after you confirm)

## Requirements

- macOS 14 or later.
- [HealthDock for Mac](https://apps.apple.com/app/apple-store/id6835271429?pt=129807629&ct=github&mt=8) (free). It contains the MCP server.
- [HealthDock for iPhone](https://apps.apple.com/app/apple-store/id6835269846?pt=129807629&ct=github&mt=8), which syncs your Apple Health data to the Mac. 7-day free trial, then $9.99/year or $24.99 one-time (US pricing). Not currently available in the EU.
- Node.js 18 or later, only if you use `npx`. See [Without Node](#without-node) otherwise.

## Quick start

### Claude Code

```sh
claude mcp add --scope user healthdock -- npx -y github:zhangxingyi-sudo/healthdock-mcp
```

### Claude Desktop

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "healthdock": {
      "command": "npx",
      "args": ["-y", "github:zhangxingyi-sudo/healthdock-mcp"]
    }
  }
}
```

### Cursor

Add to `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "healthdock": {
      "command": "npx",
      "args": ["-y", "github:zhangxingyi-sudo/healthdock-mcp"]
    }
  }
}
```

### Codex

Add to `~/.codex/config.toml`:

```toml
[mcp_servers.healthdock]
command = "npx"
args = ["-y", "github:zhangxingyi-sudo/healthdock-mcp"]
```

### Without Node

You can skip the launcher and point your client at the app directly. For example, in JSON configs:

```json
{
  "mcpServers": {
    "healthdock": {
      "command": "/Applications/HealthDock.app/Contents/MacOS/HealthDock",
      "args": ["--mcp-stdio"]
    }
  }
}
```

Restart your AI client after changing its configuration.

## Tools

| Tool | What it does | Access |
| --- | --- | --- |
| `get_health_context` | Ready-made health summary to call first: recent 7/30/90-day averages vs. your baseline, unusual recent days, life events, goal progress and recent workouts. | Read |
| `get_day_detail` | All daily summary metrics for one date, plus sleep sessions, workouts, ECG presence, life events and goal statuses. | Read |
| `get_metric_series` | Raw samples or 1/5/15-minute buckets for one metric on one date. | Read |
| `get_sleep_stages` | Minute-level sleep stages for one night across all sources, with the primary source and merged sleep sessions. | Read |
| `list_workouts` | Workouts in reverse chronological order, filterable by date range and activity type. | Read |
| `query_daily_range` | Daily summary metrics across a date range, optionally limited to selected fields. | Read |
| `list_events` | Logged life events (alcohol, illness, travel, medication, training, stress, caffeine, meal, other) in a date range. | Read |
| `list_goals` | Personal goals with 7-day achievement counts and the current streak. | Read |
| `log_event` | Records a life event the user has confirmed. | Write |
| `delete_event` | Removes a logged life event at the user's request. | Write |
| `set_goal` | Creates or updates a personal goal the user has confirmed. | Write |
| `deactivate_goal` | Stops tracking a goal at the user's request. | Write |

The four write tools only store life events and goals that the user has confirmed. They never change raw health data or Apple Health.

## Prompts

The app also provides six prompt templates:

- `weekly_review`: compares this week with the previous 28 days across sleep, recovery, activity and training, with three takeaways and one focus for next week.
- `sleep_review`: looks at recent sleep duration, bedtime and wake-time regularity, night awakenings and their effect on next-day recovery metrics.
- `recovery_check`: compares today's resting heart rate and HRV, last night's sleep and the last three days of training to suggest today's training intensity.
- `training_load`: summarizes recent training volume, flags sudden spikes or drops in load, and tracks fitness markers such as heart rate and VO2 max.
- `body_trend`: long-term trends in weight, resting heart rate, blood pressure and other body metrics, combining yearly averages with the last 90 days.
- `doctor_visit_prep`: a one-page health data summary for a doctor visit, plus 3 to 5 questions to ask.

## How it works

1. The launcher looks for the HealthDock executable in this order:
   - `HEALTHDOCK_APP`, if set. It can point to `HealthDock.app` or to the executable inside it.
   - `/Applications/HealthDock.app/Contents/MacOS/HealthDock`
   - `~/Applications/HealthDock.app/Contents/MacOS/HealthDock`
2. If it finds the app, it starts it with `--mcp-stdio` (plus any extra arguments you pass) and connects stdin, stdout and stderr straight through. The launcher writes nothing to stdout, forwards `SIGINT`, `SIGTERM` and `SIGHUP`, and exits with the app's exit code.
3. If it cannot find the app (or `HEALTHDOCK_APP` points to a missing file, or the platform is not macOS), it runs a small setup-instructions server instead. It lists the same tools, so your client shows them, but every tool call returns the install steps rather than data.

Check your setup with:

```sh
npx -y github:zhangxingyi-sudo/healthdock-mcp --doctor
```

It prints the platform, the paths it checked, whether the app was found, and what to do next.

## Privacy

The launcher does not read, store or send any health data. It makes no network requests, has no telemetry and has zero dependencies. All health data access happens inside the HealthDock app on your Mac.

## Troubleshooting

- **HealthDock for Mac is not installed.** Install it from the [Mac App Store](https://apps.apple.com/app/apple-store/id6835271429?pt=129807629&ct=github&mt=8), then restart your AI client.
- **The app is installed somewhere else.** Set `HEALTHDOCK_APP` to the path of `HealthDock.app` in your client's MCP config (`"env": { "HEALTHDOCK_APP": "..." }`), or use the [Without Node](#without-node) setup with the full path.
- **Tools show up, but every call returns install steps.** The launcher could not find the app and is in setup-instructions mode. Run `npx -y github:zhangxingyi-sudo/healthdock-mcp --doctor` to see why.
- **You are not on macOS.** HealthDock only supports macOS. On other platforms the launcher always runs in setup-instructions mode.

## Disclaimer

HealthDock shows your data and trends. It is not medical advice and does not diagnose or treat any condition.

## Links

- Product page: https://gethealthdock.com/en/apple-health-mcp/
- Website: https://gethealthdock.com/
- Support: support@gethealthdock.com

## License

The launcher in this repository is released under the [MIT License](LICENSE). The HealthDock app is separate commercial software and is not covered by this license.
