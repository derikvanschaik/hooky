import getAge from "./getAge.js";
import pool from "../db.js";

export default async function task(taskData) {
  const { data, key } = taskData;
  let result;

  switch (key) {
    case "123":
      result = await getAge(data);
      break;
    default:
      result = -1;
  }

  return result;
}
