# Islamic History Timeline

Dynamic educational website for Islamic history. It uses a Node server, JSON data files, API routes, search, filters, images, source links, and a browser form for adding new entries.

## 1. Run the Website

Open a terminal in this folder:

```bash
cd /Users/saifuddinmohammed/Documents/Codex/2026-06-12/give-me-10-website-ideas-that/outputs/islamic-history-dynamic
npm start
```

Then open:

```text
http://localhost:4173
```

## 2. How the Project Works

```text
server.js                 Node server and API routes
data/events.json          Main starter timeline database
data/custom-events.json   Entries saved from the website form
data/sources.json         Free research/image source list
public/index.html         Page structure
public/styles.css         Website design
public/app.js             Dynamic browser behavior
public/assets/*.png       Local generated display images
```

The website is dynamic because the page fetches data from these API routes:

```text
GET  /api/events
GET  /api/events/:id
GET  /api/spotlight
GET  /api/stats
GET  /api/sources
POST /api/events
```

## 3. Add More Information

Use the form on the website, or edit `data/events.json` directly.

Each entry follows this shape:

```json
{
  "id": "970-al-azhar-learning",
  "year": 970,
  "displayDate": "970 CE",
  "title": "Al-Azhar Becomes a Learning Center",
  "era": "Regional Dynasties",
  "type": "Place",
  "region": "North Africa",
  "place": "Cairo",
  "summary": "Short explanation for the timeline card.",
  "details": "Longer explanation for the detail panel.",
  "people": ["Jawhar al-Siqilli"],
  "tags": ["education", "Cairo", "Fatimid"],
  "image": "https://commons.wikimedia.org/wiki/Special:FilePath/Al-Azhar_Mosque%2C_Cairo%2C_Egypt.jpg?width=1000",
  "imageCredit": "Wikimedia Commons, Al-Azhar Mosque",
  "sourceUrl": "https://www.britannica.com/topic/al-Azhar-University"
}
```

The live cards use local generated display images so the website still looks good even when internet image URLs fail. The `image` field stores a suggested free public picture link that visitors can open from the detail panel.

## 4. Free Sources for Information

Use these first:

- The Met Heilbrunn Timeline: https://www.metmuseum.org/toah/
- Khan Academy Islamic art/history: https://www.khanacademy.org/humanities/art-islam
- Britannica: https://www.britannica.com/
- Stanford Encyclopedia of Philosophy: https://plato.stanford.edu/
- MacTutor history of mathematics: https://mathshistory.st-andrews.ac.uk/
- UNESCO World Heritage Centre: https://whc.unesco.org/
- Library of Congress collections: https://www.loc.gov/collections/
- Internet Archive texts: https://archive.org/details/texts
- OpenITI: https://openiti.org/

## 5. Free Sources for Pictures

Best options:

- Wikimedia Commons: https://commons.wikimedia.org/
- The Met Open Access collection: https://www.metmuseum.org/art/collection
- Library of Congress images: https://www.loc.gov/pictures/
- UNESCO pages for heritage sites: https://whc.unesco.org/

For Wikimedia images, you can often use:

```text
https://commons.wikimedia.org/wiki/Special:FilePath/FILE_NAME.jpg?width=1000
```

Replace `FILE_NAME.jpg` with the real file name from Wikimedia Commons. Always keep the image credit.

## 6. Suggested Pages to Add Later

- Scholar profile page
- City profile page
- Map of routes and learning centers
- Quiz mode
- Compare empires page
- Image gallery by region
- Admin login for editing entries
- Database version using SQLite or MongoDB

## 7. Publish Online

Because this is dynamic, use a Node hosting service instead of GitHub Pages.

Recommended beginner option:

- Render: create a Web Service, connect your GitHub repo, set start command to `node server.js`, then add your domain in Render's Custom Domains settings.

Other options:

- Railway: create a Node app, deploy this folder, use `npm start`.
- Replit: create a Node project and upload these files.
- Glitch: import the project and run `npm start`.

If a host gives you a `PORT` variable, this server already supports it:

```js
const PORT = process.env.PORT || 4173;
```

This project also includes `render.yaml`, which tells Render to run:

```bash
node server.js
```

and sets:

```text
HOST=0.0.0.0
```

That host value is needed on many online hosting services.

## 9. Add Your Own Domain

You cannot point a public domain directly to `127.0.0.1:4173`; that address only works on your own computer. First deploy the site online, then connect the domain.

Recommended flow with Render:

1. Push this project to GitHub.
2. In Render, create a new Web Service from the GitHub repo.
3. Use this folder as the root if Render asks for the project directory:

```text
outputs/islamic-history-dynamic
```

4. Start command:

```bash
node server.js
```

5. After deploy, open the Render service dashboard.
6. Go to Settings, then Custom Domains.
7. Add your domain, for example:

```text
example.com
www.example.com
```

8. Render will show DNS records. Copy those exact records into your domain provider, such as GoDaddy, Namecheap, Cloudflare, or Google Domains/Squarespace Domains.
9. Return to Render and click Verify.
10. Wait for DNS to update. It can be fast, but sometimes takes a few hours.

Typical DNS pattern:

```text
www     CNAME     your-service.onrender.com
@       A/ALIAS   value shown by your host
```

Always use the exact values your host gives you.

## 10. Important Reminder

Do not copy long paragraphs from sources. Read, understand, and rewrite in your own words. For images, check the license and include credit.
