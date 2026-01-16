const express = require('express');
const axios = require('axios');
const app = express();
const cors = require('cors');

// Support for environment variables (for Docker or local usage)
const DEFAULT_FIAT = process.env.DEFAULT_FIAT || "USD";
const DEFAULT_ASSET = process.env.DEFAULT_ASSET || "USDT";
const DEFAULT_TRADE_TYPE = process.env.DEFAULT_TRADE_TYPE || "SELL";

app.use(cors());

app.get('/average', async (req, res) => {
    try {
        // Priority: 1. Query Params (?fiat=...) | 2. .env | 3. Hardcoded
        const fiat = req.query.fiat || DEFAULT_FIAT;
        const asset = req.query.asset || DEFAULT_ASSET;
        const tradeType = req.query.tradeType || DEFAULT_TRADE_TYPE;
        const payTypes = req.query.payTypes ? req.query.payTypes.split(',') : [];

        const response = await axios.post('https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search', {
            fiat: fiat,
            page: 1,
            rows: 10,
            tradeType: tradeType,
            asset: asset,
            countries: [],
            proMerchantAds: false,
            shieldMerchantAds: false,
            publisherType: null,
            payTypes: payTypes 
        });

        const ads = response.data.data;

        if (!ads || ads.length === 0) {
            return res.status(404).json({ 
                error: "No se encontraron anuncios",
                debug: { fiat, asset, tradeType, payTypes } 
            });
        }

        // Extract prices and convert to numbers
        const prices = ads.map(ad => parseFloat(ad.adv.price));
        
        // Statistical calculations
        const minPrice = Math.min(...prices);
        const maxPrice = Math.max(...prices);
        const sum = prices.reduce((a, b) => a + b, 0);
        const average = sum / prices.length;

        res.json({
            config: {
                fiat,
                asset,
                tradeType,
                appliedFilters: payTypes
            },
            results: {
                average: parseFloat(average.toFixed(2)),
                minPrice: minPrice,
                maxPrice: maxPrice,
                sampleSize: prices.length,
                allPrices: prices // So you can view the complete list during testing
            },
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error("Error en Binance Request:", error.message);
        res.status(500).json({ error: "Error conectando con Binance" });
    }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Crypto Service running on port ${PORT}`));