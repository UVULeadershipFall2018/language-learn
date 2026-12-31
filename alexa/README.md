# Alexa skill: "Family Money"

A **private** Alexa skill (development stage only, never published) that records and checks the
girls' money by voice. It works on the Echo devices signed in to the same Amazon account as the
developer console.

```
Alexa, tell Family Money that Sophia made her bed
Alexa, ask Family Money to subtract 3 dollars from Zoe for ice cream
Alexa, ask Family Money how much does everyone have
Alexa, ask Family Money to undo
```

## How it works

Alexa → AWS Lambda `language-learn-alexa` (us-west-2, `lambda/index.mjs`) → `POST /api/voice` on the app,
authenticated with the device key named **"Alexa"** (listed under Parent area → 📱 Phones & voice; *Revoke*
there disconnects Alexa). The Lambda only answers requests from the configured `SKILL_ID`.

Lambda environment (set via the AWS CLI, never committed): `API_URL`, `DEVICE_KEY`, `SKILL_ID`.

## One-time setup in the Alexa developer console

1. Sign in at <https://developer.amazon.com/alexa/console/ask> with **the Amazon account your Echo uses**.
2. **Create Skill** → name `Family Money`, locale **English (US)** → type **Other** → **Custom** →
   hosting **Provision your own** → template **Start from Scratch** → Create.
3. **Build → Interaction Model → JSON Editor** → paste `interaction-model.json` → **Save** → **Build skill**.
4. **Build → Endpoint** → **AWS Lambda ARN** → Default Region:
   `arn:aws:lambda:us-west-2:749766109408:function:language-learn-alexa` → **Save**.
   The same page shows **Your Skill ID** (`amzn1.ask.skill.…`): send it to the maintainer.
5. Maintainer: set `SKILL_ID` and allow Alexa to invoke the function (see below).
6. **Test** tab → enable testing in **Development**. Try it in the simulator, then on the Echo.

### Maintainer step 5

```bash
SKILL=amzn1.ask.skill.xxxx
P="--profile bidpilot --region us-west-2"
aws lambda add-permission $P --function-name language-learn-alexa --statement-id alexa-skill \
  --action lambda:InvokeFunction --principal alexa-appkit.amazon.com --event-source-token "$SKILL"
# Update SKILL_ID while keeping the other variables (never print them):
T=$(mktemp -d); aws lambda get-function-configuration $P --function-name language-learn-alexa --query Environment --output json \
 | jq --arg s "$SKILL" '{FunctionName:"language-learn-alexa",Environment:{Variables:(.Variables+{SKILL_ID:$s})}}' > $T/env.json
aws lambda update-function-configuration $P --cli-input-json file://$T/env.json >/dev/null; rm -rf $T
```

## Updating the Lambda code

```bash
node --test alexa/lambda/index.test.mjs
(cd alexa/lambda && zip -q /tmp/alexa-lambda.zip index.mjs)
aws lambda update-function-code --profile bidpilot --region us-west-2 --function-name language-learn-alexa --zip-file fileb:///tmp/alexa-lambda.zip
```
