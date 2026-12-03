import { mount } from "svelte";
import App from "./App.svelte";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/instrument-sans";
import "./styles/tokens.css";
import "./styles/base.css";

const target = document.getElementById("root");
if (!target) throw new Error("Taskazi root element is missing");
mount(App, { target });
