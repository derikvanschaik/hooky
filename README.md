### What is this? 

This is a simple server written in nodejs to help you execute tasks with webhooks. 


### Why? 

We are using way too much sass: Zapier, n8n, make, etc just to execute tasks. There are many upsides to using Zapier
especially if you are working with non developers with some technical chops. Regardless, these services come at a very high cost: 2k task executions starts at about \$ 60 on Zapier. Yes, you could self host n8n but why not just write a simple webhook api, write the connectors yourself and host it for as little as \$ 7 on a server on Render (or cheaper on a VPS). Writing connectors for tasks are usually pretty trivial. Lets just do it ourselves and have unlimited tasks and own our flows. 


### General Principle + Getting Started: 

Webhook endpoints are already wired up at: `/webhook/<webhook-id>`

The server parses the request body made to that endpoint and passes it on to a task handler through a background job. 

Import your function into the task handler so that it executes your function for `<webhook-id>`. 

#### First task Example:

When claude goes down, I want to write a trello ticket so that I can see this when I hop back into my board. 

First, I am going to create a function stub (task) in a new file created in the `tasks/` folder.
```
// I named this: handleClaudeStatus.js

async function handleClaudeAlert(data) {
  // do something here later
  console.log('handleClaudeAlert', data);
}

export default handleClaudeAlert;

```

Then I am going to add a random webhookid in `tasks/handler.js` so that when this gets hit, we can execute our task: 

```
import handleClaudeStatus from "./handleClaudeStatus.js";
// ^ Import your function we just created

import pool from "../db.js";

export default async function task(taskData) {
  const { data, key } = taskData;
  let result;

  switch (key) {
    case "123":
      result = await getAge(data);
      break;
    // here is our webhookid and handler: 
    case "randomwebhookidforclaudestatus":
        result = await handleClaudeStatus(data);
        break;

    default:
      result = -1;
  }

  return result;
}

```

Now to start the server and test it:

```
node --env-file=.env main.js
```

Then hit your new endpoint with curl:

```
curl -X POST http://localhost:3000/webhook/randomwebhookidforclaudestatus \
  -H "Content-Type: application/json" \
  -d '{"status": "down", "service": "claude"}'
```

You should see `Thanks!` back, and in your server logs you'll see the output from your task handler fire.
I will leave the implementation of writing to trello using their REST API as an exercise to the reader ;). 

### Architectural Decisions + Limitations

The goal of this project is to keep things as simple as possible so you can focus on writing your tasks, not maintaining infrastructure.

**No framework.** The server is plain Node.js with no Express or Fastify. Fewer dependencies means less to update, less to break.

**EventEmitter for background jobs.** When a webhook comes in, the task is dispatched via Nodes events emitter. The HTTP response returns immediately while your task runs in the background. This is simple, has zero dependencies, and works well for moderate task volumes.

The tradeoff: if your process crashes mid-task, that execution is lost. There's no retry logic and no durable queue. For most internal tools and hobby projects this is fine. If you need guaranteed delivery or are processing a high volume of tasks, you'd want to swap the EventEmitter out for something like a Redis-backed queue (BullMQ, etc.).

The rest of the stack (Postgres for logging, a simple dashboard) is there to give you visibility without adding complexity. The idea is: clone it, write your tasks, deploy it, and move on.
