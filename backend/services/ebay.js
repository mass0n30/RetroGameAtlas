
// storing access token server side in global variable 
// Update Logic to use Exp and 
let ebayAccessToken = null;
let ebayTokenExpiresAt = null;

 async function getEbayToken() {
  const now = Date.now();

  if (ebayAccessToken && now < ebayTokenExpiresAt) {
    return ebayAccessToken;
  }

  const res = await fetch('https://api.ebay.com/identity/v1/oauth2/token',
    {
      method:'POST', signal: AbortSignal.timeout(3500),
      
      headers: {
        'Content-Type' : 'application/x-www-form-urlencoded',
        Authorization: "Basic " + Buffer.from(
          `${process.env.EBAY_APP_ID}:${process.env.EBAY_APP_SECRET}`
        ).toString("base64"),
      
      },
      body: "grant_type=client_credentials&scope=https://api.ebay.com/oauth/api_scope",
    }
  );

  if (!res.ok) {
    return null;
  }

  const data = await res.json();
  ebayAccessToken = data.access_token;
  ebayTokenExpiresAt = Date.now() + data.expires_in * 1000; 
  return data.access_token;

};

async function getGamePrice(gameName, platform) {
  if (!process.env.EBAY_APP_ID || !process.env.EBAY_APP_SECRET) return [];
  const token = await getEbayToken();
  if (!token) return [];
  const signal = AbortSignal.timeout(5000);
  for (const suffix of [' authentic -repro -reproduction -bootleg -fake', '']) {
    const query = new URLSearchParams({
      q: gameName + ' ' + platform + suffix,
      category_ids: '139973', limit: '5', filter: 'buyingOptions:{FIXED_PRICE}',
    });
    const res = await fetch('https://api.ebay.com/buy/browse/v1/item_summary/search?' + query, {
      signal, headers: { Authorization: 'Bearer ' + token, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US' },
    });
    if (!res.ok) return [];
    const { itemSummaries } = await res.json();
    if (itemSummaries?.length) return itemSummaries;
  }
  return [];
}

module.exports = { getGamePrice };
