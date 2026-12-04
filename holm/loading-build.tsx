// Build-only: render the original self-host loaders before any browser JS runs.
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import List from '../src/app/prompts/(list)/loading';
import Detail from '../src/app/prompts/[id]/loading';
import {DirectoryPlaceholder} from './ui/directory-placeholder';
import {LandingPlaceholder} from './ui/landing-placeholder';
import {PagePlaceholder} from './ui/page-placeholder';
process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries({teams:<DirectoryPlaceholder kind="teams"/>,bots:<DirectoryPlaceholder kind="bots"/>,skills:<DirectoryPlaceholder kind="skills"/>,home:<LandingPlaceholder/>,list:<List/>,detail:<Detail/>,ranking:<PagePlaceholder rows header/>,generic:<PagePlaceholder header/>}).map(([key,view])=>[key,renderToStaticMarkup(view)]))));
