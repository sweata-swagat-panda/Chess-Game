# Liquid Nebula Chess - Mobile Edition

A futuristic 3D chess game with stunning visual effects, optimized for iOS and Android devices.

## Features

- ✨ Cinematic 3D graphics with nebula background
- 🎮 Touch-optimized controls
- 📱 Fully responsive for mobile devices
- ♟️ Complete chess rules implementation
- 🌟 Prismatic capture effects
- 🔄 Camera rotation and zoom

## Mobile Controls

### Touch Gestures
- **Tap**: Select and move pieces
- **Double-tap**: Deselect piece
- **Pinch**: Zoom in/out
- **Two-finger drag**: Rotate camera view
- **Rotation buttons**: Quick 45° rotation

## How to Play on Mobile

### Option 1: Progressive Web App (PWA)

1. Open `index.html` in your mobile browser
2. On iOS: Tap Share → Add to Home Screen
3. On Android: Tap Menu → Add to Home Screen
4. Launch from your home screen like a native app

### Option 2: Deploy to Web Hosting

Deploy the files to any web hosting service:

**Free Hosting Options:**
- GitHub Pages
- Netlify
- Vercel
- Firebase Hosting

**Steps:**
1. Upload `index.html`, `game.js`, and `styles.css`
2. Access via your mobile browser
3. Add to home screen for app-like experience

### Option 3: Create Native Apps

#### For iOS (using Capacitor):

```bash
npm install -g @capacitor/cli
npm install @capacitor/core @capacitor/ios
npx cap init "Liquid Nebula Chess" com.yourname.chess
npx cap add ios
npx cap copy
npx cap open ios
```

Then build in Xcode and deploy to App Store.

#### For Android (using Capacitor):

```bash
npm install -g @capacitor/cli
npm install @capacitor/core @capacitor/android
npx cap init "Liquid Nebula Chess" com.yourname.chess
npx cap add android
npx cap copy
npx cap open android
```

Then build in Android Studio and deploy to Google Play.

### Option 4: Cordova (Alternative)

```bash
npm install -g cordova
cordova create chess com.yourname.chess LiquidNebulaChess
cd chess
# Copy your files to www/ folder
cordova platform add ios
cordova platform add android
cordova build ios
cordova build android
```

## Game Rules

Standard chess rules apply:
- Pawns move forward 1 square (2 on first move), capture diagonally
- Rooks move horizontally/vertically
- Knights move in L-shape
- Bishops move diagonally
- Queens move in any direction
- Kings move 1 square in any direction

## Browser Compatibility

- iOS Safari 12+
- Chrome for Android 80+
- Samsung Internet 10+
- Firefox Mobile 68+

## Performance Tips

- Close other apps for better performance
- Use WiFi for initial load (Three.js library)
- Reduce browser tabs
- Enable hardware acceleration in browser settings

## Local Testing

Simply open `index.html` in any modern browser. For mobile testing:
1. Connect your phone to the same WiFi as your computer
2. Use a local server: `python -m http.server 8000`
3. Access from phone: `http://YOUR_COMPUTER_IP:8000`

## Credits

Built with Three.js for 3D rendering
Optimized for mobile touch interactions
