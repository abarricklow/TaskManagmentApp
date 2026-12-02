![Rooted Logo](/demoPhotos/Rooted_Cover.png)

# Rooted - Task Management App
Designed for neurodivergent people, Rooted helps users manage daily tasks while reducing cognitive load. The app provides cute in-app incentives stylized as a virtual plant collection.

# Motivation
We wanted to create a product with the end user in mind through every step. Starting with an app idea, we scrapped app stores for reviews of similar apps, taking note of all the stengths and shortcomings. We then designed several versions of how users could interact with the platform through wireframes, and sent out surveys to potential users to pick their preffered design. Building out the app was the best part, getting to see all of our decisions come to life in a mobile app. Towards the end of the building phase we created another survey, this time letting the participants explore the app while we observe and ask questions about the usability. Taking their feedback we have created the final version of Rooted.

# Main Features
## Priority Tasks
![Rooted Home Page](/demoPhotos/rootedHome.jpg)
Users complete tasks to grow their plant and add them to their plant shelf. The home page gives users a quick look at their tasks and a view of the current plant they growing.

## Category Page
<img src="/demoPhotos/rootedcategory.jpg" alt="Category Page" width="400">

## Adding A Task Page
### Quick Add
<img src="/demoPhotos/rootededit.jpg" alt="Task Page" width="400">

### AI Brain Dump Feature
<img src="/demoPhotos/rootedselect.jpg" alt="AI Feature Page" width="400">

## Plant Shelf
<img src="/demoPhotos/rootedplants.PNG" alt="Plant Shelf Page" width="400">

## Wellness Page
<img src="/demoPhotos/rootedwellness.jpg" alt="Wellness Page" width="400">

### White Noise
<img src="/demoPhotos/rootedwhitenoise.jpg" alt="White Noise Page" width="400">

### Journaling
<img src="/demoPhotos/rootedJounrnal.jpg" alt="Journaling Page" width="400">

### Meditation
<img src="/demoPhotos/rootedmeditation.jpg" alt="Meditation Page" width="400">

### Gratitude
<img src="/demoPhotos/rootedgratitude.jpg" alt="Gratitude Page" width="400">


<img src="/demoPhotos/rootedwhitenoise.jpg" alt="White Noise Page" width="25%">
<img src="/demoPhotos/rootedJounrnal.jpg" alt="Journaling Page" width="25%">
<img src="/demoPhotos/rootedmeditation.jpg" alt="Meditation Page" width="25%">
<img src="/demoPhotos/rootedgratitude.jpg" alt="Gratitude Page" width="25%">


# Work Distrubution


# Instructions Enviornment

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).To create this app, we followed the tutorial here: https://docs.expo.dev/tutorial/create-your-first-app/. This README will describe the commands for installing packages and running the app as a website locally. These instructions are for Mac OSX. I used Visual Studio Code. 

## Running Instructions
Open a terminal in the app root directory. Run the commands below. 
1. Install dependencies
Use Node.js 26.13.0 (the version pinned in `.nvmrc`) with npm 11. If you use nvm:

   ```bash
   nvm install
   nvm use
   npm install
   ```

If nvm is not already installed, install it first, then run the commands above.

2. Start the app

   ```bash
   npx expo start
   ```

In the output, Expo prints a QR code for Expo Go and reports a URL such as `exp://192.168.0.127:8081`. Scan that QR code with the Camera app and open the link in Expo Go. Keep the phone and Mac on the same Wi-Fi network. Do not scan the `http://localhost:8081` web address. Expo automatically advertises the Mac's current LAN address.

## Running the front end and back end

Quick add saves a task name, optional due date, and selected category to the local SQLite database. Personal, Work, School, and Other categories are available by default; custom categories can also be created.

Brain dump uses the Express API in `server/index.ts`. The API sends requests to a free model served locally by Ollama; no API key is needed. Keep Ollama and the API running while using brain dump.

### One-time setup

Install dependencies and configure the local environment from the app root:

```bash
npm install
cp .env.example .env
```

Install Ollama on macOS and download the configured model:

```bash
brew install ollama
ollama pull llama3.2:1b
```

Start Ollama in its own terminal and leave it running:

```bash
ollama serve
```

`OLLAMA_HOST` defaults to `http://127.0.0.1:11434`, and `OLLAMA_MODEL` selects the downloaded model. The API limits brain dumps to 4,000 characters.

### Start the back end

In a new terminal at the app root, start the API:

```bash
npm run api
```

The API listens on `http://localhost:3001` by default. You can check that it is running by opening `http://localhost:3001/api/health`; it should return `{"status":"ok"}`.

### Start the front end

To run on a phone with Expo Go instead of the browser, start Expo with `npx expo start` and scan its QR code with the Camera app. Keep the phone and Mac on the same Wi-Fi network. The mobile app derives the API host from the Expo development connection. 

The app is configured for the React Native New Architecture and includes the required Worklets Babel plugin. Ollama hosts and caches the model on the server, so phones and browsers do not need to download or run it. Model output may vary and should be reviewed before saving.
