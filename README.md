# Competition shots

The match page for Allsparks shot stats. Record the match here. The robot is not on this Wi-Fi during a game. After the match, add the robot log and sync. The page lines each ball up with rpm, distance, and the teleop clock.

Open the hosted page: <https://the-allsparks.github.io/competition-shots/>

## During the match

Press **Start teleop** when teleop begins. The clock is 2:00.

| Key | Ball |
| --- | --- |
| 1 | On target, stayed in |
| 2 | On target, bounced out |
| 3 | Near miss |
| 4 | Wide |
| T | Start or restart the clock |
| N | Didn't see this ball |
| U | Undo |

A held key does not repeat. Typing in a field does not fire a key. Team number, both drivers, and details can be filled in after the match. The same person typed in both driver fields counts once.

## After the match

Paste a log or choose a file, then **Sync robot log**.

| Log | What it is |
| --- | --- |
| `log v1` | The custom shot log from BumbleBee Shots. Each line is seconds into teleop, rpm, and inches. This is the log that lines up with the clock on this page. |
| Shop file `v1` | `shots.txt` from the Hub. `S` rows are the shots. |
| CSV | A header row with time and rpm. A short table is one row per ball. A long table uses an index, feed, or shot column for each ball. |
| `.tlog` | TRACE log from the Hub. |
| `.wpilog` | WPILOG, including the file TRACE writes for AdvantageScope. |

A `.tlog` or `.wpilog` is a time series. A shot is a rising mark on a channel whose name is an index, feed, or shot. Rpm comes from `ActiveRpm` or `MotorTargetRpm`. Distance comes from `HiveIn` when that channel is in inches. Times in those files are seconds from the first record. The custom `log v1` uses seconds since PLAY.

Press **Save to sheet** to store the balls. Paste the web app link that ends in `/exec`. The script is `sheets.gs` in this repo. In the Google Sheet, Extensions → Apps Script, paste it, then Deploy → New deployment → Web app. Execute as you. Who has access: Anyone. After any script change, Deploy → Manage deployments → pencil → New version → Deploy, and copy the new `/exec` link. Saving the script does not update that link.

## Check the log reader

```
node logs.test.js
```
