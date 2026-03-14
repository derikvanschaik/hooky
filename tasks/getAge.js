async function getAge(data) {
  const name = data.name;
  const url = "https://api.agify.io?name=" + name;
  const resp = await fetch(url);
  return await resp.json();
}

export default getAge;
