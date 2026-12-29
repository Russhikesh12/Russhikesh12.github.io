# Rushikesh Patil, Data Engineer

The source of my portfolio, a single page covering my experience, projects, skills and contact details.
It is plain HTML, CSS and JavaScript, with no build step and nothing to install.

Site address once published: https://russhikesh12.github.io

![Headline "I turn raw change events into clean tables" beside tangled lines sorting into five coloured bands](og.png)

## What's on the page

- **Hero:** tangled lines sort into five bands, drawn with WebGL
- **About me:** my history shown as versions of a row, the way an SCD Type 2 table keeps it
- **Experience:** a diagram that acts out each part of the pipeline as you scroll
- **Projects:** a Spotify pipeline and an NYC Taxi lakehouse on Azure, each explained in four animated steps
- **Skills:** pick a place to see the skills used there, or a skill to see where it was used
- **Education and contact**

The menu stays at the top on wide screens and marks the section being read. On phones it folds behind a button.

The page has dark and light themes and works on phones. Visitors who ask their device to reduce motion
get a still version, and the text can be read without JavaScript.

The tiles in the diagrams are illustrations, not real data. That includes the "Trips by borough" bars.

## Preview

Open `index.html` in a browser. No server is needed.

## Publish on GitHub Pages

1. On the `Russhikesh12` account, create a public repository named `Russhikesh12.github.io`.
2. Put the contents of this folder at the root of its `main` branch, so `index.html` is at the top level.
3. In Settings > Pages, choose "Deploy from a branch", then `main` and `/ (root)`.

If you use a different address, update the `canonical`, `og:url` and `og:image` lines in `index.html`.

## Files

| File | What it does |
| --- | --- |
| `index.html` | All the text and the page structure |
| `styles.css` | Colours, type, layout and most of the motion |
| `script.js` | Headline entrance, menu, About me, skill links and the theme switch |
| `scenes.js` | The Experience and project diagrams |
| `hero.js` | The moving lines in the hero |
| `og.png` | The preview shown when the link is shared (1200 x 630) |
| `favicon.svg` | The browser tab icon |
| `fonts/` | Big Shoulders and Albert Sans. The page loads the `.woff2` files; the `.ttf` files are the originals |
| `Rushikesh-Patil-Resume.pdf` | The resume behind the download links |

## Make changes

- **Headline:** edit it in `index.html`, keeping each word in its own `<span>` so it can animate.
  `og.png` is a picture of the hero, so replace it too.
- **Resume:** replace the PDF and keep the same file name.
- **Colours:** the variables are at the top of `styles.css`, as `light-dark(light, dark)`. The hero's
  line colours are `DARK` and `LIGHT` in `hero.js`, the browser bar colours are in `labelTheme` in `script.js`, and the footer bands are under `.bands` in `styles.css`.
- **About me:** copy a `<li class="version">` block in `index.html`. Give it a new `version-` id, put the end
  date in both the text and `data-end`, and add its colour beside the other `.version:nth-child` lines in `styles.css`.
- **Skills:** `data-in` on each skill lists where it was used: `internship`, `spotify` or `taxi`.
- **Diagrams:** the labels are in `index.html` and the tile positions are in `scenes.js`.
- **CGPA bar:** the ninth and tenth cells under `.meter` in `styles.css` set where the fill stops.

## Credits

Big Shoulders and Albert Sans are used under the SIL Open Font License 1.1. The licence is in `fonts/OFL.txt`.
