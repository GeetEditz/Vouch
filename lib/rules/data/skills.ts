/**
 * Skill dictionary: one skill per line as `canonical|alias|alias`.
 * Matching is case-insensitive. Add rows here; no logic changes are needed.
 */
const TABLE = `
javascript|js|ecmascript|es6|es2015
typescript|ts
python|python3|python 3
java|core java|java 8|java 11|java 17
c
c++|cpp
c#|csharp|c sharp
go|golang
rust
ruby
php
swift
kotlin
scala
r
dart
perl
lua
haskell
elixir
erlang
clojure
objective-c|objective c|obj-c
matlab
groovy
julia
solidity
assembly
bash|shell scripting|shell script
powershell
sql
plsql|pl/sql
t-sql|tsql
html|html5
css|css3
sass|scss
less css
xml
json
yaml
markdown
webassembly|wasm
graphql
react|reactjs|react.js|react js
react native|react-native
next.js|nextjs|next js
vue|vue.js|vuejs|vue 3
nuxt|nuxt.js|nuxtjs
angular|angularjs|angular.js
svelte|sveltekit
solidjs|solid.js
ember|ember.js
backbone|backbone.js
jquery
redux|redux toolkit|rtk
zustand
mobx
recoil
tanstack query|react query
rxjs
tailwind css|tailwind|tailwindcss
bootstrap
material ui|mui|material-ui
chakra ui|chakra-ui
ant design|antd
shadcn|shadcn/ui
styled components|styled-components
emotion
webpack
vite
rollup
parcel
babel
esbuild
turborepo
nx
storybook
framer motion
three.js|threejs
d3|d3.js
chart.js|chartjs
gsap
pwa|progressive web app|progressive web apps
web components
accessibility|a11y|wcag
responsive design|responsive web design
seo
node.js|node|nodejs|node js
express|express.js|expressjs
nestjs|nest.js|nest js
fastify
koa
hapi
deno
bun
django
flask
fastapi|fast api
pyramid
tornado
celery
spring|spring framework
spring boot|springboot
hibernate
jpa
struts
jsp
servlets
maven
gradle
asp.net|asp.net core|aspnet
.net|dotnet|dot net|.net core
entity framework
laravel
symfony
codeigniter
wordpress
drupal
magento
shopify
ruby on rails|rails|ror
sinatra
phoenix
gin
echo framework
fiber
actix
grpc
rest api|rest apis|restful|restful api|restful apis|rest
soap
websockets|websocket|web sockets
socket.io
trpc
openapi|swagger
microservices|microservice
serverless
oauth|oauth2|oauth 2.0
jwt|json web token
sso
postgresql|postgres|psql
mysql
mariadb
sqlite
oracle|oracle db
sql server|mssql|ms sql
mongodb|mongo|mongo db
mongoose
redis
memcached
cassandra
dynamodb|dynamo db
couchdb
couchbase
neo4j
elasticsearch|elastic search
opensearch
solr
firebase
firestore
supabase
cockroachdb
clickhouse
snowflake
bigquery|big query
redshift
databricks
hive
hbase
influxdb
timescaledb
pinecone
weaviate
qdrant
prisma
drizzle
typeorm
sequelize
sqlalchemy
knex
kafka|apache kafka
rabbitmq|rabbit mq
activemq
nats
sqs
sns
pubsub|pub/sub
aws|amazon web services
azure|microsoft azure
gcp|google cloud|google cloud platform
ec2
s3
lambda|aws lambda
cloudfront
rds
ecs
eks
cloudformation
cloudwatch
api gateway
azure devops
cloudflare
vercel
netlify
heroku
digitalocean
docker
kubernetes|k8s
helm
openshift
istio
terraform
pulumi
ansible
puppet
chef
vagrant
packer
jenkins
github actions
gitlab ci|gitlab-ci|gitlab ci/cd
circleci|circle ci
travis ci
argocd|argo cd
ci/cd|cicd|ci-cd|continuous integration
devops
sre|site reliability
linux|unix
ubuntu
nginx
apache
tomcat
iis
git
github
gitlab
bitbucket
svn
jira
confluence
prometheus
grafana
datadog
new relic
splunk
sentry
elk|elk stack
logstash
kibana
opentelemetry
jest
vitest
mocha
chai
jasmine
karma
cypress
playwright
selenium
puppeteer
webdriverio
testing library|react testing library
enzyme
junit
testng
mockito
pytest
unittest
rspec
phpunit
nunit
xunit
postman
jmeter
k6
gatling
appium
cucumber
bdd
tdd|test driven development
unit testing
integration testing
automation testing|test automation
manual testing
android
ios
flutter
xamarin
ionic
cordova
jetpack compose
swiftui
uikit
expo
android studio
xcode
machine learning|ml
deep learning
nlp|natural language processing
computer vision
data science
data analysis|data analytics
data engineering
generative ai|genai|gen ai
llm|large language models
langchain
llamaindex
rag|retrieval augmented generation
prompt engineering
openai
hugging face|huggingface
tensorflow
pytorch
keras
scikit-learn|sklearn|scikit learn
pandas
numpy
scipy
matplotlib
seaborn
xgboost
opencv
mlflow
kubeflow
sagemaker
vertex ai
airflow|apache airflow
spark|apache spark|pyspark
hadoop
flink
dbt
etl
data warehousing|data warehouse
tableau
power bi|powerbi
looker
excel|advanced excel
statistics
a/b testing|ab testing
figma
sketch
adobe xd
photoshop
illustrator
ui design
ux design|ux
wireframing
prototyping
system design
data structures
algorithms
oop|object oriented programming|object-oriented programming
design patterns
distributed systems
multithreading|multi-threading|concurrency
networking
tcp/ip
dns
security|cybersecurity|cyber security
penetration testing|pentesting
owasp
cryptography
siem
blockchain
web3|web3.js
ethers.js
smart contracts
embedded c|embedded systems|embedded
rtos
iot
arduino
raspberry pi
fpga
verilog
vhdl
unity
unreal engine|unreal
opengl
vulkan
salesforce
apex
servicenow
sap
abap
workday
dynamics 365
sharepoint
power apps|powerapps
rpa
uipath
automation anywhere
database administration|dba
artificial intelligence
operating systems|operating system
software testing
api integration|api development
full stack development|full-stack development
agile
scrum
kanban
mern|mern stack
mean|mean stack
lamp
jamstack
htmx
alpine.js
astro
remix
gatsby
electron
tauri
webrtc
ffmpeg
protobuf|protocol buffers
avro
parquet
consul
vault
keycloak
auth0
stripe
razorpay
twilio
sendgrid
contentful
strapi
sanity
algolia
segment
mixpanel
google analytics|ga4
`;

export type SkillEntry = { canonical: string; aliases: string[] };

export const SKILLS: SkillEntry[] = TABLE.trim()
  .split("\n")
  .map((line) => {
    const [canonical, ...aliases] = line.split("|") as [string, ...string[]];
    return { canonical, aliases };
  });

/**
 * Names that are also ordinary words or letters. They count only where the text
 * is clearly listing technologies.
 */
export const AMBIGUOUS_SKILLS: ReadonlySet<string> = new Set([
  "c",
  "r",
  "go",
  "swift",
  "spring",
  "express",
  "rust",
  "dart",
  "chef",
  "puppet",
  "rest",
  "less css",
  "gin",
  "fiber",
  "unity",
  "sketch",
  "expo",
  "remix",
  "astro",
  "segment",
  "sanity",
  "vault",
  "lambda",
  "mean",
]);

/** Phrases before a skill that mean the person doesn't have it. */
export const NEGATIONS = [
  "no experience",
  "no exposure",
  "not familiar",
  "never used",
  "without",
  "keen to learn",
  "want to learn",
  "wish to learn",
  "looking to learn",
  "yet to learn",
  "interested in learning",
  "currently learning",
];

/** Phrases that mean the person knows it lightly (weighted 0.5 in matching). */
export const FAMILIAR_MARKERS = [
  "familiar with",
  "familiarity with",
  "familiar",
  "basic knowledge of",
  "basic understanding of",
  "basics of",
  "basic",
  "exposure to",
  "beginner in",
  "beginner",
];
