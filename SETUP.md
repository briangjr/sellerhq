# SellerHQ 0.4 • Grade review

This is a separate copy of the Netlify project. See EBAY.md for the independent eBay connection. Use a new private GitHub repository or a separate branch and a separate Netlify project for testing. The app uses browser storage. A new address starts with a separate ledger. Export a backup from the original app before any migration. Never commit backups, real card photos or credentials.

## Launch a test deployment

1. Extract the archive. Upload the contents together, including public, netlify, netlify.toml and test.mjs, at the repository root. Use Netlify's Git integration so it packages the function. A static drag-and-drop upload of public alone omits AI.
2. Select that test repository and branch in Netlify. Leave the build command empty. Publish public. The configuration selects netlify/functions automatically.
3. In the Netlify project environment variables, create OPENAI_API_KEY with a billed OpenAI API project key. Create SELLERHQ_PASSCODE with a separate randomly generated 32-character alphanumeric value kept in a password manager. Mark both secret, restrict them to Functions where available, and only enable them in the trusted test context. Redeploy after changing values. Never put either value in GitHub source or chat. The optional SELLERHQ_MODEL defaults to gpt-5.4 and must support image input, structured outputs and web search.
4. Enable private visitor access where available. The review code gates paid requests only. It is not a site login. Do not give untrusted branches secret access. Set API usage alerts and check billing. One inspection and one market search make separate paid calls. Web search may have additional charges. The server requests store=false. Provider retention rules still apply.
5. Open the site on your phone. Select Collection, open one card and choose Grade review. Or use Grade review on Overview. Verify the card identity including any parallel, serial run, autograph or variation. Upload the front and back and add your observations. Optional details can show edge wear and angled surface reflections. Use a neutral background with no addresses or personal details.
6. Enter only the review code in SellerHQ. Run Analyze front and back, then Find recent sales & listings. Each search is a fresh request. Check each linked source. Select only confirmed exact sales. Enter a supported sale manually where necessary. Keep unknowns blank. Use Save review summary before closing. It exports a local JSON report without your photos or secrets. Closing discards the unsaved review. Existing card records remain intact.

## Interpreting the report

The assessment is independent of PSA. It cannot verify authenticity or see every defect. The model supplies a qualitative downside scenario. No statistical probabilities are claimed. The calculator requires all four prices and a usable assessment before giving a positive recommendation. It tests at most a 9 as the downside even if the photo screen suggests 10. The result is sensitive to lower grades, fees, insurance and actual resale liquidity.

Search uses public web evidence and may return no matches. It excludes unsupported source URLs and old results. A source link alone cannot verify the price or match. Check the original title, slab label, number, parallel, date, USD price and whether it sold. Active asks never enter automated calculations. Selected sales use the median. Avoid duplicate sales reported on multiple sites. Manual prices are your own assumptions. The identical sale cost assumption applies to raw and graded cards. Adjust costs and rerun for a higher service tier. The purchase cost cancels in the comparison against selling raw, but remains in absolute profit.

## Checks

Run node test.mjs with Node 22 or 24. The tests use mock responses and make no paid calls. The manual calculator and direct eBay links work without API credentials. The live integration must be checked on your own configured test deployment. Large or slow requests can time out. If that happens, verify usage before retrying. No card is listed or submitted by Grade review.

[PSA standards](https://www.psacard.com/gradingstandards) · [PSA service levels](https://www.psacard.com/services/grading-pricing) · [Netlify environment variables](https://docs.netlify.com/build/functions/environment-variables/) · [OpenAI API keys](https://platform.openai.com/api-keys)
