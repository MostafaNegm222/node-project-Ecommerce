const Product = require("../models/productModel.js")
const ALLOWED_OPERATORS = ["gt", "gte", "lt", "lte"];
// Fields a client may never filter or select.
const BLOCKED_FIELDS = ["isDeleted", "password", "confirmOTP", "OTPExpired", "__v"];
const MAX_LIMIT = 100;
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

class ApiFeatures {
  constructor(query, searchQuery) {
    this.query = query;
    this.searchQuery = searchQuery;
  }

  filter() {
    let mongoObj = {};
    let queryObj = { ...this.searchQuery };
    let excludedQuery = ["search", "sort", "limit", "skip", "fields","page"];
    excludedQuery.forEach((v) => delete queryObj[v]);
    Object.keys(queryObj).forEach((field) => {
      let value = queryObj[field];
      if (typeof value !== "string") return;
      if (field.includes("[")) {
        let key = field.split("[")[0];
        let operator = field.split("[")[1].replace("]", "");
        if (BLOCKED_FIELDS.includes(key) || key.startsWith("$")) return;
        if (!ALLOWED_OPERATORS.includes(operator)) return;
        if (!mongoObj[key]) mongoObj[key] = {};
        mongoObj[key][`$${operator}`] = isNaN(value) ? value : Number(value);
      } else {
        if (BLOCKED_FIELDS.includes(field) || field.startsWith("$")) return;
        mongoObj[field] = isNaN(value) ? value : Number(value);
      }
    });
    this.query = this.query.find(mongoObj)
    return this
  }

  search () {
    if(typeof this.searchQuery.search === "string" && this.searchQuery.search) {
          let keyword = escapeRegex(this.searchQuery.search.slice(0, 100))
          this.query = this.query.find({
            $or : [
             { title : {$regex:`^${keyword}` , $options:"i"}},
             { name : {$regex:keyword , $options:"i"}},
             { description : {$regex:keyword , $options:"i"}},
            ]
          })
        }
        return this
  }

  sort () {
    if(typeof this.searchQuery.sort === "string" && this.searchQuery.sort) {
      let sortedBy = this.searchQuery.sort.split(",").join(" ")
      this.query = this.query.sort(sortedBy)
    } else {
      this.query = this.query.sort("_id")
    }
    return this
  }

  fields () {
     const wanted = typeof this.searchQuery.fields === "string"
       ? this.searchQuery.fields.split(",").filter((f) => f && !f.startsWith("-") && !BLOCKED_FIELDS.includes(f))
       : []
     if(wanted.length) {
          this.query = this.query.select(wanted.join(" "))
        } else {
          this.query = this.query.select("-isDeleted -__v")
        }

        return this
  }

  pagination() {
  let limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(this.searchQuery.limit, 10) || 10));
  let page = Math.max(1, parseInt(this.searchQuery.page, 10) || 1);
  let skip = (page - 1) * limit;
  this.query = this.query.skip(skip).limit(limit);

  return this;
}
}

module.exports = ApiFeatures
