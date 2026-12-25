# Punjabi Dhaba website

This is a simple website made of plain files. It needs no database and works on any basic web hosting.

## Before you go live

Please do these things first:

1. **Check the map pin.** Tap Get Directions on your phone and check that it leads to your door.
2. **Correct your Google profile.** It still gives your street as "abc".
3. **Add your own dish photos.** Pictures marked SAMPLE PHOTO were taken somewhere else.
4. **Summer dishes.** Beef Karahi, Beef White Karahi and Desi Murgh Karahi are marked sold out. Change them to Available in the Menu Manager when summer comes.
5. **Your web address.** The pages expect `https://punjabi-dhaba-phalore.pages.dev`. If you get a different address, open the 5 public `.html` pages in Notepad and replace it there. This makes the picture appear when someone shares a link.
6. **The Menu Manager.** Read "Protect the Menu Manager" below.

## Look at the website on your computer

Double-clicking `index.html` is not enough, because browsers block the menu file when a page is opened that way. Use one of these:

- **VS Code:** install the "Live Server" extension, open this folder, then click "Go Live".
- **Node.js:** open a terminal in this folder, run `npx http-server -c-1`, then open the address it shows.
- **Python:** open a terminal in this folder, run `python -m http.server 8000`, then open `http://localhost:8000`.

## Change the menu

1. Open `admin.html` on your website, for example `https://your-address/admin.html`.
2. Add, edit, move or delete dishes and categories. You can also mark a dish as sold out or featured. The home page shows the first 6 featured dishes that are available. It also shows every available item in the **Deals** category. To stop a deal, mark it as sold out or delete it.
3. Press **Preview** to see your changes.
4. Leave **"This menu still has sample dishes or prices"** unticked, unless you are only testing.
5. Press **Download menu.json**.
6. Replace `data/menu.json` in the website folder on your computer with the new file. Then put it online, as described in "Every time you change something" below.
7. Go back to the Menu Manager and press **Check if it is live**.

Good to know:

- Your draft is saved only in the browser you are using. It is not on your other phone or computer, and customers cannot see it.
- Clearing your browser data deletes the draft. Download the file to keep it.
- The file must be called exactly `menu.json`. If your computer names it `menu (1).json`, rename it before you upload it.
- Keep a copy of the old `menu.json`. To go back to it, upload the old copy again.
- To carry on with a menu on another device, use **Import a menu.json**.

## Change the phone, address, hours and facilities

Open `data/site.json` in a text editor. Change only the words between the quote marks, and keep the quotes and commas. Then upload the file to the `data` folder.

- **Phone number:** change `phoneDisplay`, `phoneInternational` and `whatsappNumber`. The Call buttons use this number.
- **Second phone number:** change `phone2Display` and `phone2International`. To remove it, make both empty: `""`.
- **Street:** change `street`, and remove the square brackets.
- **Map:** the site uses your Google Plus Code, VJW8+MW. If you move, change it in `street`, `mapsLink` and `searchText`.
- **Delivery:** change the words in `delivery`. To remove it, use `"summary": ""`.
- **Sample photo notice:** when every photo is your own, change `"photosAreSamples": true` to `"photosAreSamples": false`.
- **Facilities:** `"status": "available"` shows "Yes", and `"status": "confirm"` shows "Call to confirm". Write the real details in `description`, then empty the note so that it reads `"missing": ""`. If you do not have a facility, delete its whole block, from `{` to `}`, and the comma beside it.

If the website says details did not load after an edit, a quote mark or comma is probably missing. Paste the file into a "JSON validator" website to find the mistake.

The page titles, the short descriptions used by Google and a few sentences are written inside the `.html` files. If your name, town, hours or payment method changes, update those too.

## Replace the photos

The easiest way is to give your photo the same name as the sample and replace it. The "SAMPLE PHOTO" label is part of the picture, so it goes too.

- Dish photos are in `images/menu`.
- All other photos are in `images/site`. The large photo on the home page is `front.jpg`, which is also on the Contact page and in the gallery.

For the best result:

- Use landscape photos in 4:3 shape, about 800 x 600 pixels. Use about 1000 x 750 for `front.jpg`.
- Keep each photo under about 150 KB, so that pages open quickly on phones. A free tool such as squoosh.app can make photos smaller.
- Use small letters and hyphens in file names, such as `beef-nihari.jpg`.

For a new dish, upload the photo to `images/menu`, then type its path in the Menu Manager, for example `images/menu/fish-fry.jpg`.

The gallery list is at the bottom of `data/site.json`. When you replace a sample photo, also delete its line from `images/CREDITS.txt`. The sample photos from Flickr need their credit for as long as you use them.

## Put the website online

Cloudflare Pages puts the website online for free and gives you a free address ending in `.pages.dev`.

**The first time**

1. Double-click `make-upload.bat`. It creates a folder called `upload` with only the files the website needs.
2. Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com) and confirm your email.
3. Go to **Workers & Pages**, then **Create application**, **Get started**, **Drag and drop your files**.
4. Type the project name `punjabi-dhaba-phalore`. This becomes your web address, so check the spelling.
5. Drag the `upload` folder into the box and select **Deploy site**.
6. Open the address on your phone. Test Call, Directions, WhatsApp and Menu.
7. Add the address to your Google profile as your website.

**Every time you change something**

1. Put the changed file in the main website folder. For the menu, replace `data/menu.json`.
2. Double-click `make-upload.bat` again.
3. In Cloudflare, open your project, select **Create a new deployment**, choose **Production**, and drag in the `upload` folder.

Always drag in the whole `upload` folder, not one file. Each upload replaces the whole website.

You can use a different host instead. Upload what is inside the `upload` folder, keeping the folders as they are.

## Protect the Menu Manager

`admin.html` has no password. A password written inside the page would not be secure, because anyone could read it. Use the password feature of your hosting instead.

Someone who finds the page cannot change your live menu, because that needs your hosting login. It is still better to lock it.

- **Cloudflare Pages, the easy way:** delete `admin.html` from the `upload` folder before you drag it in, and use the Menu Manager on your own computer.

- **cPanel hosting:** the "Directory Privacy" tool locks a whole folder, and locking the main folder would lock the whole website. Ask your hosting support: "Please add password protection to the single file admin.html."
- **Apache hosting, if you are comfortable with it:** create a password file with your host's tool, then add this to the `.htaccess` file in the main folder. Use the real path of your password file.

  ```
  <Files "admin.html">
    AuthType Basic
    AuthName "Menu Manager"
    AuthUserFile /home/your-account/.htpasswds/passwd
    Require valid-user
  </Files>
  ```

- **Cloudflare:** use Cloudflare Access to protect the path `/admin.html`. If your host also opens the page as `/admin`, protect that too.
- **Netlify and similar hosts:** look for "password protection" or "basic authentication" in the settings. It may need a paid plan.
- **No password feature?** Do not upload `admin.html`. Use it on your own computer, as described in "Look at the website on your computer", and upload only the new `menu.json`.

After you set the password, open `admin.html` in a private window to check that it asks for it.

The page also asks search engines not to list it, and no public page links to it.

## What is in this folder

| File or folder | What it is |
| --- | --- |
| `index.html`, `menu.html`, `rooms.html`, `gallery.html`, `contact.html` | The public pages |
| `admin.html` | The Menu Manager |
| `data/menu.json` | All dishes and prices |
| `data/site.json` | Phone, address, hours, facilities and gallery list |
| `images/` | Photos, drawings and photo credits |
| `make-upload.bat` | Double-click to prepare the `upload` folder |
| `upload/` | A copy made for uploading. Do not edit it, because it is replaced each time |
| `my-photos/` | Your original photos. Keep them on your computer |
| `css/`, `js/`, `fonts/` | Design, behaviour and lettering. The moving drawings are in `css/motion.css` and `js/motion.js`. The home page dishes that fall onto a plate while scrolling use the pictures in `images/show/` (`vessel-…` is the empty plate, `food-…` is what falls into it). "Live from our grill" uses the pictures in `images/grill/`. The deals on the home page put themselves together from the pieces in `images/deals/`; a deal that gets a new photo in the Menu Manager shows that photo instead. All names and prices come from `data/menu.json` |
| The Inventstarts card | The small button at the bottom right and the last footer line open it. Its text, WhatsApp number and links are at the end of each public page, under `id="maker"`. Change all five pages together |
