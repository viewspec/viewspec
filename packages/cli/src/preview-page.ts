const style = `
  :root { color-scheme: light; font: 14px/1.5 system-ui, sans-serif; color: #18181b; background: #f4f4f5; }
  body { margin: 0; }
  header { position: sticky; top: 0; padding: 12px 24px; background: #fff; border-bottom: 1px solid #d4d4d8; }
  h1, #status { margin: 0; font-size: 14px; }
  #status { color: #52525b; }
  #problems { margin: 8px 0 0; padding: 0; list-style: none; max-height: 40vh; overflow: auto; }
  #problems:empty { display: none; }
  #problems li { padding: 4px 0; overflow-wrap: anywhere; }
  #problems b { display: inline-block; min-width: 5em; color: #b91c1c; font-variant-numeric: tabular-nums; }
  header.outdated { border-bottom: 3px solid #b91c1c; }
  main { overflow-x: auto; }
  main svg { display: block; }
`;

const script = `
  const status = document.querySelector("#status");
  const problemList = document.querySelector("#problems");
  const header = document.querySelector("header");
  const main = document.querySelector("main");
  const events = new EventSource("/events");

  events.onmessage = ({ data }) => {
    const { svg, problems } = JSON.parse(data);
    if (svg !== undefined) main.innerHTML = svg;
    header.classList.toggle("outdated", problems.length > 0);
    problemList.replaceChildren(...problems.map(({ line, column, message }) => {
      const item = document.createElement("li");
      const place = document.createElement("b");
      place.textContent = "Line " + line + ":" + column + " ";
      item.append(place, message);
      return item;
    }));
    const count = problems.length === 1 ? "1 problem. " : problems.length + " problems. ";
    status.textContent = problems.length === 0
      ? "Up to date. Save the file to update."
      : count + (svg === undefined
        ? "Fix the file to see the wireframe."
        : "The wireframe below is from the last save without problems.");
  };

  events.onerror = () => {
    status.textContent = "Disconnected. Run viewspec preview again.";
  };
`;

/** Builds the page that shows the wireframe. `nonce` allows its one script to run. */
export function renderPage(name: string, nonce: string): string {
  const title = name.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} – ViewSpec preview</title>
<style>${style}</style>
</head>
<body>
<header>
<h1>${title}</h1>
<div role="status">
<p id="status">Loading…</p>
<ul id="problems" aria-label="Problems" tabindex="0"></ul>
</div>
</header>
<main aria-label="Wireframe" tabindex="0"></main>
<script nonce="${nonce}">${script}</script>
</body>
</html>
`;
}
