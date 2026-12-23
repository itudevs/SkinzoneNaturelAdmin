[# SkinzoneNaturelAdmin
Skinzone Naturel Admin System which provides the business Skinzone Naturel with management ,tracking of stock inlcuding products and treatments and How many people and the transaction that occured within a month
](https://github.com/itudevs/SkinzoneNaturelAdmin/wiki)

## Development

The application source is written in TypeScript and uses Create React App.

```bash
npm install
npm start
```

### Firebase configuration

Create a Firebase web app and copy its configuration values from Firebase
Console > Project settings > Your apps into a `.env` file in the project root.
Use `.env.example` as the list of required variable names. Do not use the
placeholder values from that example. Restart `npm start` after changing `.env`.

Run the TypeScript compiler without emitting files:

```bash
npm run typecheck
```
