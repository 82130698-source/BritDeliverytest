# BritDelivery (React JS front end)

Groceries and meals from local stores, to your door. Compare prices, order by chat and follow your order live.

This version is **React only**: there is no backend and no database. All data is sample data (`src/data.js`)
and every change (cart, orders, drivers, stock) is saved in the browser with `localStorage`.

## Features
- Customer: Home, Stores, Shop with price comparison, AI assistant (rule based, sample data), Cart, My orders with live map
- Out-of-stock products show an available alternative; the assistant also suggests one
- Smart dispatch: the nearest and best-rated available driver gets the order
- Driver panel: availability, assigned orders, Delivered button, map, update location
- Admin panel: overview, orders, smart dispatch, drivers, products (stock), stores, users, reset data
- Arabic / English (right-to-left) and light / dark mode

## Demo accounts
| Role | Email | Password |
|---|---|---|
| Admin | admin@brit.test | admin123 |
| Driver | ali@brit.test | driver123 |
| Customer | customer@brit.test | customer123 |

(`omar@brit.test` and `sami@brit.test` are two more drivers, password `driver123`. You can also sign up as a new customer.)

## Run
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

## Push to GitHub
```bash
git init
git add .
git commit -m "BritDelivery React app"
git branch -M main
git remote add origin https://github.com/<your-user>/<your-repo>.git
git push -u origin main
```

## Folder structure
```
src/
  main.jsx          app start (HashRouter + provider)
  App.jsx           routes and role guard
  AppContext.jsx    state: login, cart, orders, dispatch, language, theme
  data.js           sample stores, products, prices, users, drivers
  utils.js          price helpers, driver ranking, assistant logic
  i18n.js           English and Arabic texts
  components/       Layout (header, tabs), MapView (Leaflet map)
  pages/            Login, Home, Stores, Shop, Assistant, Cart, Orders, Driver, Admin
```
Passwords in `data.js` are plain text only because this is a demo with no server.
