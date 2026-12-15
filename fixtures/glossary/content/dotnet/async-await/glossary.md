---
updated: 2026-12-15
---

# Async/await в .NET: глоссарий

## Terms

| Term | Kind | Definition | Card |
| --- | --- | --- | --- |
| Task | term | Обещание результата асинхронной операции, которое можно ожидать через `await` | |
| SynchronizationContext | term | Куда вернётся продолжение после `await`: например, в поток UI | |
| Non-blocking | buzzword | Обычно значит «поток не ждёт ввода-вывода»; уточняй, не блокирует ли код где-то ещё | |
